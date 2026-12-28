import cv2
import numpy as np
from mtcnn import MTCNN

detector = MTCNN()

def detect_and_crop_face(image: np.ndarray) -> np.ndarray | None:
    rgb_image = cv2.cvtColor(image, cv2.COLOR_BGR2RGB)
    results = detector.detect_faces(rgb_image)

    if not results:
        return None

    best_face = max(results, key=lambda x: x['confidence'])

    if best_face['confidence'] < 0.90:
        return None

    x, y, w, h = best_face['box']
    x, y = max(0, x), max(0, y)

    cropped_face = rgb_image[y:y+h, x:x+w]
    resized_face = cv2.resize(cropped_face, (160, 160))

    return resized_face