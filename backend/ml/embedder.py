import numpy as np
from deepface import DeepFace

def get_face_embedding(face_image: np.ndarray) -> np.ndarray | None:
    try:
        result = DeepFace.represent(
            img_path=face_image,
            model_name="Facenet512",
            enforce_detection=False,
            detector_backend="skip"
        )
        embedding = np.array(result[0]['embedding'])
        embedding = embedding / np.linalg.norm(embedding)
        return embedding
    except Exception as e:
        print(f"Embedding error: {e}")
        return None