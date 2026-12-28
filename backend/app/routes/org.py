from fastapi import APIRouter, Depends, HTTPException, status
from sqlalchemy.orm import Session
from .. import models, schemas
from ..database import get_db
from ..auth import hash_password, verify_password, create_access_token, get_current_org

router = APIRouter()

@router.post("/register", response_model=schemas.OrgResponse)
def register_org(org_data: schemas.OrgRegister, db: Session = Depends(get_db)):
    existing = db.query(models.Organization).filter(
        models.Organization.email == org_data.email
    ).first()
    if existing:
        raise HTTPException(status_code=400, detail="Email already registered")

    slug = org_data.name.lower().strip().replace(" ", "-")

    new_org = models.Organization(
        name=org_data.name,
        email=org_data.email,
        hashed_password=hash_password(org_data.password),
        unique_slug=slug,
        geo_lat=org_data.geo_lat,
        geo_lng=org_data.geo_lng,
        geo_radius_meters=org_data.geo_radius_meters
    )
    db.add(new_org)
    db.commit()
    db.refresh(new_org)
    return new_org

@router.post("/login", response_model=schemas.TokenResponse)
def login_org(credentials: schemas.OrgLogin, db: Session = Depends(get_db)):
    org = db.query(models.Organization).filter(
        models.Organization.email == credentials.email
    ).first()
    if not org or not verify_password(credentials.password, org.hashed_password):
        raise HTTPException(status_code=401, detail="Invalid email or password")

    token = create_access_token({"org_id": org.id})
    return {"access_token": token, "token_type": "bearer", "unique_slug": org.unique_slug}