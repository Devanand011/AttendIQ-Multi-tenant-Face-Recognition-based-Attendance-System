from fastapi import APIRouter, Depends, HTTPException, UploadFile, File, Form
from sqlalchemy.orm import Session
from .. import models
from ..database import get_db
from ..auth import get_current_org
from backend.ml.detector import detect_and_crop_face
from backend.ml.embedder import get_face_embedding
from backend.ml.classifier import find_match
import numpy as np
import cv2
import math
from datetime import datetime, timedelta, timezone

router = APIRouter()

IST = timezone(timedelta(hours=5, minutes=30))


def haversine(lat1, lng1, lat2, lng2):
    R = 6371000
    phi1, phi2 = math.radians(lat1), math.radians(lat2)
    dphi = math.radians(lat2 - lat1)
    dlambda = math.radians(lng2 - lng1)
    a = math.sin(dphi / 2) ** 2 + math.cos(phi1) * math.cos(phi2) * math.sin(dlambda / 2) ** 2
    return R * 2 * math.atan2(math.sqrt(a), math.sqrt(1 - a))


def start_of_today_utc():
    """Midnight today in IST, converted to naive UTC (how timestamps are stored)."""
    now_ist = datetime.now(IST)
    midnight_ist = now_ist.replace(hour=0, minute=0, second=0, microsecond=0)
    return midnight_ist.astimezone(timezone.utc).replace(tzinfo=None)


def process_frame(frame_bytes, org_id, db):
    np_arr = np.frombuffer(frame_bytes, np.uint8)
    image = cv2.imdecode(np_arr, cv2.IMREAD_COLOR)

    cropped_face = detect_and_crop_face(image)
    if cropped_face is None:
        return None, "No face detected"

    embedding = get_face_embedding(cropped_face)
    if embedding is None:
        return None, "Could not extract embedding"

    result = find_match(embedding, org_id, db)
    if result is None:
        return None, "Face not recognized"

    employee_id, confidence = result
    if confidence < 0.6:
        return None, f"Low confidence: {confidence:.2f}"

    return (employee_id, confidence), None


@router.get("/geofence-status")
def geofence_status(
    org_slug: str,
    gps_lat: float,
    gps_lng: float,
    db: Session = Depends(get_db)
):
    org = db.query(models.Organization).filter(
        models.Organization.unique_slug == org_slug
    ).first()
    if not org:
        raise HTTPException(status_code=404, detail="Organization not found")

    distance = haversine(org.geo_lat, org.geo_lng, gps_lat, gps_lng)
    return {
        "org_name": org.name,
        "inside_geofence": distance <= org.geo_radius_meters,
        "distance": round(distance, 1),
        "radius": org.geo_radius_meters
    }


@router.post("/preview")
def preview_face(
    org_slug: str = Form(...),
    gps_lat: float = Form(...),
    gps_lng: float = Form(...),
    frame: UploadFile = File(...),
    db: Session = Depends(get_db)
):
    org = db.query(models.Organization).filter(
        models.Organization.unique_slug == org_slug
    ).first()
    if not org:
        raise HTTPException(status_code=404, detail="Organization not found")

    distance = haversine(org.geo_lat, org.geo_lng, gps_lat, gps_lng)
    inside_geofence = distance <= org.geo_radius_meters

    contents = frame.file.read()
    result, error = process_frame(contents, org.id, db)
    if result is None:
        raise HTTPException(status_code=401, detail=error)

    employee_id, confidence = result

    employee = db.query(models.Employee).filter(
        models.Employee.id == employee_id,
        models.Employee.org_id == org.id
    ).first()
    if not employee:
        raise HTTPException(status_code=404, detail="Employee not found")

    return {
        "name": employee.name,
        "employee_id": employee.id,
        "confidence": round(confidence * 100, 2),
        "inside_geofence": inside_geofence,
        "distance": round(distance, 1)
    }


@router.post("/public/mark")
def public_mark_attendance(
    org_slug: str = Form(...),
    gps_lat: float = Form(...),
    gps_lng: float = Form(...),
    frame: UploadFile = File(...),
    db: Session = Depends(get_db)
):
    org = db.query(models.Organization).filter(
        models.Organization.unique_slug == org_slug
    ).first()
    if not org:
        raise HTTPException(status_code=404, detail="Organization not found")

    distance = haversine(org.geo_lat, org.geo_lng, gps_lat, gps_lng)
    if distance > org.geo_radius_meters:
        raise HTTPException(
            status_code=403,
            detail=f"Outside office radius. You are {distance:.0f}m away (limit {org.geo_radius_meters:.0f}m)"
        )

    contents = frame.file.read()
    result, error = process_frame(contents, org.id, db)
    if result is None:
        raise HTTPException(status_code=401, detail=error)

    employee_id, confidence = result

    employee = db.query(models.Employee).filter(
        models.Employee.id == employee_id,
        models.Employee.org_id == org.id
    ).first()
    if not employee:
        raise HTTPException(status_code=404, detail="Employee not found")

    existing = db.query(models.AttendanceLog).filter(
        models.AttendanceLog.employee_id == employee.id,
        models.AttendanceLog.org_id == org.id,
        models.AttendanceLog.timestamp >= start_of_today_utc()
    ).first()

    if existing:
        raise HTTPException(status_code=409, detail=f"{employee.name} already marked attendance today")

    log = models.AttendanceLog(
        employee_id=employee.id,
        org_id=org.id,
        timestamp=datetime.utcnow(),
        gps_lat=gps_lat,
        gps_lng=gps_lng,
        status="present"
    )
    db.add(log)
    db.commit()

    return {
        "message": f"Welcome, {employee.name}!",
        "confidence": round(confidence * 100, 2),
        "timestamp": log.timestamp.isoformat() + "Z"
    }


@router.post("/mark")
def mark_attendance(
    gps_lat: float = Form(...),
    gps_lng: float = Form(...),
    frame: UploadFile = File(...),
    db: Session = Depends(get_db),
    current_org=Depends(get_current_org)
):
    distance = haversine(current_org.geo_lat, current_org.geo_lng, gps_lat, gps_lng)
    if distance > current_org.geo_radius_meters:
        raise HTTPException(status_code=403, detail=f"Outside geofence. Distance: {distance:.1f}m")

    contents = frame.file.read()
    result, error = process_frame(contents, current_org.id, db)
    if result is None:
        raise HTTPException(status_code=401, detail=error)

    employee_id, confidence = result

    employee = db.query(models.Employee).filter(
        models.Employee.id == employee_id,
        models.Employee.org_id == current_org.id
    ).first()
    if not employee:
        raise HTTPException(status_code=404, detail="Employee not found")

    log = models.AttendanceLog(
        employee_id=employee.id,
        org_id=current_org.id,
        timestamp=datetime.utcnow(),
        gps_lat=gps_lat,
        gps_lng=gps_lng,
        status="present"
    )
    db.add(log)
    db.commit()

    return {
        "message": f"Welcome, {employee.name}!",
        "confidence": round(confidence * 100, 2),
        "timestamp": log.timestamp.isoformat() + "Z"
    }


@router.get("/logs")
def get_logs(
    db: Session = Depends(get_db),
    current_org=Depends(get_current_org)
):
    rows = (
        db.query(models.AttendanceLog, models.Employee)
        .join(models.Employee, models.AttendanceLog.employee_id == models.Employee.id)
        .filter(models.AttendanceLog.org_id == current_org.id)
        .order_by(models.AttendanceLog.timestamp.desc())
        .all()
    )

    return [
        {
            "id": log.id,
            "employee_id": emp.id,
            "employee_name": emp.name,
            "employee_code": emp.employee_code,
            "timestamp": log.timestamp.isoformat() + "Z",
            "status": log.status,
            "gps_lat": log.gps_lat,
            "gps_lng": log.gps_lng
        }
        for log, emp in rows
    ]