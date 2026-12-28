from fastapi import APIRouter, Depends, HTTPException, UploadFile, File, Form
from sqlalchemy.orm import Session
from .. import models, schemas
from ..database import get_db
from ..auth import get_current_org
from backend.ml.detector import detect_and_crop_face
from backend.ml.embedder import get_face_embedding
import numpy as np
import cv2

router = APIRouter()

@router.post("/", response_model=schemas.EmployeeResponse)
def create_employee(
    name: str = Form(...),
    employee_code: str = Form(...),
    db: Session = Depends(get_db),
    current_org=Depends(get_current_org)
):
    existing = db.query(models.Employee).filter(
        models.Employee.employee_code == employee_code,
        models.Employee.org_id == current_org.id
    ).first()
    if existing:
        raise HTTPException(status_code=400, detail="Employee code already exists")

    employee = models.Employee(
        name=name,
        employee_code=employee_code,
        org_id=current_org.id
    )
    db.add(employee)
    db.commit()
    db.refresh(employee)
    return employee

@router.post("/frame")
def upload_frame(
    employee_id: int = Form(...),
    frame: UploadFile = File(...),
    db: Session = Depends(get_db),
    current_org=Depends(get_current_org)
):
    employee = db.query(models.Employee).filter(
        models.Employee.id == employee_id,
        models.Employee.org_id == current_org.id
    ).first()
    if not employee:
        raise HTTPException(status_code=404, detail="Employee not found")

    contents = frame.file.read()
    np_arr = np.frombuffer(contents, np.uint8)
    image = cv2.imdecode(np_arr, cv2.IMREAD_COLOR)

    cropped_face = detect_and_crop_face(image)
    if cropped_face is None:
        raise HTTPException(status_code=400, detail="No face detected in frame")

    embedding = get_face_embedding(cropped_face)
    if embedding is None:
        raise HTTPException(status_code=400, detail="Could not extract face embedding")

    sample = models.FaceSample(
        employee_id=employee_id,
        org_id=current_org.id,
        embedding=embedding.tolist()
    )
    db.add(sample)
    db.commit()

    return {"message": "Frame processed successfully"}

@router.get("/", response_model=list[schemas.EmployeeResponse])
def get_employees(
    db: Session = Depends(get_db),
    current_org=Depends(get_current_org)
):
    employees = db.query(models.Employee).filter(
        models.Employee.org_id == current_org.id
    ).all()
    return employees