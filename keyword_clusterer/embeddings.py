import logging
import time
from typing import List
from openai import OpenAI

logger = logging.getLogger(__name__)


class EmbeddingGenerator:
    def __init__(self, api_key: str, model: str = "text-embedding-3-small"):
        self.client = OpenAI(api_key=api_key)
        self.model = model

    def generate_embeddings(self, texts: List[str], batch_size: int = 100) -> List[List[float]]:
        embeddings = []
        total_batches = (len(texts) + batch_size - 1) // batch_size

        logger.info(f"Generating embeddings for {len(texts)} keywords using {self.model}")
        logger.info(f"Processing in {total_batches} batches of {batch_size}")

        for i in range(0, len(texts), batch_size):
            batch = texts[i:i + batch_size]
            batch_num = i // batch_size + 1

            try:
                logger.info(f"Processing batch {batch_num}/{total_batches}")
                response = self.client.embeddings.create(
                    input=batch,
                    model=self.model
                )

                batch_embeddings = [item.embedding for item in response.data]
                embeddings.extend(batch_embeddings)

                if i + batch_size < len(texts):
                    time.sleep(0.5)

            except Exception as e:
                logger.error(f"Error generating embeddings for batch {batch_num}: {str(e)}")
                raise

        logger.info(f"Successfully generated {len(embeddings)} embeddings")
        return embeddings
