import numpy as np
from sqlalchemy.orm import Session

def find_match(embedding: np.ndarray, org_id: int, db: Session, threshold: float = 0.6):
    from backend.app.models import FaceSample

    samples = db.query(FaceSample).filter(
        FaceSample.org_id == org_id
    ).all()

    if not samples:
        return None

    best_score = -1
    best_employee_id = None

    for sample in samples:
        stored = np.array(sample.embedding)
        score = np.dot(embedding, stored) / (np.linalg.norm(embedding) * np.linalg.norm(stored))
        if score > best_score:
            best_score = score
            best_employee_id = sample.employee_id

    if best_score < threshold:
        return None

    return best_employee_id, float(best_score)