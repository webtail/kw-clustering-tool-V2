export interface KeywordRow {
  query: string;
  clicks?: number;
  impressions?: number;
  entity?: string;
  relevance_score?: string;
  intent?: string;
  query_class?: string;
  has_brand?: string;
  main_cluster_id?: number;
  main_cluster_label?: string;
  sub_cluster_id?: number;
  sub_cluster_label?: string;
  semantic_cluster_id?: number;
  semantic_cluster_label?: string;
  [key: string]: any;
}

export interface ClusteringConfig {
  method: 'kmeans' | 'hdbscan';
  numClusters?: number;
  minClusterSize: number;
  model: 'text-embedding-3-small' | 'text-embedding-3-large';
  apiKey: string;
  businessContext?: string;
}

export interface ClusteringResult {
  keywords: KeywordRow[];
  totalClusters: number;
  noisePoints?: number;
}
