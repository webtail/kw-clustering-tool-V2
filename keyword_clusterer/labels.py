import logging
from typing import List, Dict
from collections import Counter

logger = logging.getLogger(__name__)


class ClusterLabelGenerator:
    def __init__(self, keywords: List[str], cluster_ids: List[int]):
        self.keywords = keywords
        self.cluster_ids = cluster_ids

    def generate_labels(self, max_keywords: int = 3) -> Dict[int, str]:
        logger.info("Generating cluster labels")

        clusters = {}
        for keyword, cluster_id in zip(self.keywords, self.cluster_ids):
            if cluster_id not in clusters:
                clusters[cluster_id] = []
            clusters[cluster_id].append(keyword)

        labels = {}
        for cluster_id, cluster_keywords in clusters.items():
            if cluster_id == -1:
                labels[cluster_id] = "Noise/Unclustered"
                continue

            sorted_keywords = sorted(cluster_keywords, key=len)

            top_keywords = sorted_keywords[:max_keywords]

            label = ", ".join(top_keywords)
            if len(cluster_keywords) > max_keywords:
                label += f" (+{len(cluster_keywords) - max_keywords} more)"

            labels[cluster_id] = label

            logger.debug(f"Cluster {cluster_id}: {len(cluster_keywords)} keywords -> '{label}'")

        logger.info(f"Generated labels for {len(labels)} clusters")
        return labels

    def get_cluster_statistics(self) -> Dict[int, Dict]:
        clusters = {}
        for keyword, cluster_id in zip(self.keywords, self.cluster_ids):
            if cluster_id not in clusters:
                clusters[cluster_id] = {
                    "keywords": [],
                    "count": 0
                }
            clusters[cluster_id]["keywords"].append(keyword)
            clusters[cluster_id]["count"] += 1

        return clusters
