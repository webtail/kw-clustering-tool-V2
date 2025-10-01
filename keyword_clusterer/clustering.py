import logging
import numpy as np
from typing import List, Tuple, Optional
from sklearn.cluster import KMeans, HDBSCAN as SKLearnHDBSCAN
from sklearn.metrics import silhouette_score
from collections import Counter

logger = logging.getLogger(__name__)


class KeywordClusterer:
    def __init__(self, method: str = "kmeans"):
        self.method = method
        self.model = None
        self.labels = None

    def find_optimal_clusters(self, embeddings: np.ndarray, min_clusters: int = 2, max_clusters: int = 20) -> int:
        if len(embeddings) < max_clusters:
            max_clusters = max(2, len(embeddings) // 2)

        logger.info(f"Finding optimal number of clusters (testing {min_clusters} to {max_clusters})")

        silhouette_scores = []
        inertias = []

        for k in range(min_clusters, max_clusters + 1):
            kmeans = KMeans(n_clusters=k, random_state=42, n_init=10)
            labels = kmeans.fit_predict(embeddings)
            inertias.append(kmeans.inertia_)

            if len(set(labels)) > 1:
                score = silhouette_score(embeddings, labels)
                silhouette_scores.append((k, score))

        if not silhouette_scores:
            return min_clusters

        optimal_k = max(silhouette_scores, key=lambda x: x[1])[0]
        logger.info(f"Optimal number of clusters: {optimal_k}")

        return optimal_k

    def cluster_kmeans(self, embeddings: np.ndarray, n_clusters: Optional[int] = None) -> np.ndarray:
        if n_clusters is None:
            n_clusters = self.find_optimal_clusters(embeddings)

        logger.info(f"Clustering with K-means (k={n_clusters})")
        self.model = KMeans(n_clusters=n_clusters, random_state=42, n_init=10)
        self.labels = self.model.fit_predict(embeddings)

        cluster_counts = Counter(self.labels)
        logger.info(f"Cluster distribution: {dict(cluster_counts)}")

        return self.labels

    def cluster_hdbscan(self, embeddings: np.ndarray, min_cluster_size: int = 5) -> np.ndarray:
        logger.info(f"Clustering with HDBSCAN (min_cluster_size={min_cluster_size})")
        self.model = SKLearnHDBSCAN(min_cluster_size=min_cluster_size)
        self.labels = self.model.fit_predict(embeddings)

        cluster_counts = Counter(self.labels)
        n_noise = cluster_counts.get(-1, 0)
        n_clusters = len([k for k in cluster_counts.keys() if k != -1])

        logger.info(f"Found {n_clusters} clusters")
        logger.info(f"Noise points: {n_noise}")
        logger.info(f"Cluster distribution: {dict(cluster_counts)}")

        return self.labels

    def fit(self, embeddings: np.ndarray, n_clusters: Optional[int] = None, min_cluster_size: int = 5) -> np.ndarray:
        embeddings_array = np.array(embeddings)

        if self.method == "kmeans":
            return self.cluster_kmeans(embeddings_array, n_clusters)
        elif self.method == "hdbscan":
            return self.cluster_hdbscan(embeddings_array, min_cluster_size)
        else:
            raise ValueError(f"Unknown clustering method: {self.method}")
