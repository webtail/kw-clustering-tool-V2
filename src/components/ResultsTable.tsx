import { Download, Trash2 } from 'lucide-react';
import { KeywordRow } from '../types';
import { useMemo, useState } from 'react';
import { ClusterModal } from './ClusterModal';

interface ResultsTableProps {
  keywords: KeywordRow[];
  onDownload: () => void;
  onDelete: (indices: number[]) => void;
}

export function ResultsTable({ keywords, onDownload, onDelete }: ResultsTableProps) {
  const [selectedCluster, setSelectedCluster] = useState<{
    id: number;
    label: string;
    level: 'main' | 'sub' | 'semantic';
    parentIds?: { mainId?: number; subId?: number; }
  } | null>(null);

  const [selectedRows, setSelectedRows] = useState<Set<number>>(new Set());

  const [filters, setFilters] = useState({
    query: '',
    entity: '',
    relevance_score: '',
    intent: '',
    query_class: '',
    has_brand: '',
    main_cluster_label: '',
    sub_cluster_label: '',
    semantic_cluster_label: '',
  });

  const toggleSelectAll = () => {
    if (selectedRows.size === filteredKeywords.length) {
      setSelectedRows(new Set());
    } else {
      const allIndices = filteredKeywords.map((_, idx) =>
        keywords.findIndex(kw => kw === filteredKeywords[idx])
      );
      setSelectedRows(new Set(allIndices));
    }
  };

  const toggleSelectRow = (index: number) => {
    const newSelected = new Set(selectedRows);
    if (newSelected.has(index)) {
      newSelected.delete(index);
    } else {
      newSelected.add(index);
    }
    setSelectedRows(newSelected);
  };

  const handleDelete = () => {
    if (selectedRows.size === 0) return;
    if (confirm(`Weet je zeker dat je ${selectedRows.size} keyword(s) wilt verwijderen?`)) {
      onDelete(Array.from(selectedRows));
      setSelectedRows(new Set());
    }
  };

  const filteredKeywords = useMemo(() => {
    return keywords.filter((kw) => {
      const matchesQuery = !filters.query ||
        kw.query?.toLowerCase().includes(filters.query.toLowerCase());
      const matchesEntity = !filters.entity ||
        kw.entity?.toLowerCase().includes(filters.entity.toLowerCase());
      const matchesRelevanceScore = !filters.relevance_score ||
        kw.relevance_score?.toLowerCase().includes(filters.relevance_score.toLowerCase());
      const matchesIntent = !filters.intent ||
        kw.intent?.toLowerCase().includes(filters.intent.toLowerCase());
      const matchesQueryClass = !filters.query_class ||
        kw.query_class?.toLowerCase().includes(filters.query_class.toLowerCase());
      const matchesBrand = !filters.has_brand ||
        kw.has_brand?.toLowerCase().includes(filters.has_brand.toLowerCase());
      const matchesMainCluster = !filters.main_cluster_label ||
        kw.main_cluster_label?.toLowerCase().includes(filters.main_cluster_label.toLowerCase());
      const matchesSubCluster = !filters.sub_cluster_label ||
        kw.sub_cluster_label?.toLowerCase().includes(filters.sub_cluster_label.toLowerCase());
      const matchesSemanticCluster = !filters.semantic_cluster_label ||
        kw.semantic_cluster_label?.toLowerCase().includes(filters.semantic_cluster_label.toLowerCase());

      return matchesQuery && matchesEntity && matchesRelevanceScore && matchesIntent &&
             matchesQueryClass && matchesBrand && matchesMainCluster && matchesSubCluster &&
             matchesSemanticCluster;
    });
  }, [keywords, filters]);

  const stats = useMemo(() => {
    const entityCounts = new Map<string, number>();
    const intentCounts = new Map<string, number>();
    const queryClassCounts = new Map<string, number>();
    const brandCounts = new Map<string, number>();
    const mainClusterCounts = new Map<string, number>();
    const subClusterCounts = new Map<string, number>();
    const semanticClusterCounts = new Map<string, number>();

    filteredKeywords.forEach((kw) => {
      if (kw.entity && kw.entity !== '-') {
        entityCounts.set(kw.entity, (entityCounts.get(kw.entity) || 0) + 1);
      }
      if (kw.intent && kw.intent !== '-') {
        intentCounts.set(kw.intent, (intentCounts.get(kw.intent) || 0) + 1);
      }
      if (kw.query_class && kw.query_class !== '-') {
        queryClassCounts.set(kw.query_class, (queryClassCounts.get(kw.query_class) || 0) + 1);
      }
      if (kw.has_brand && kw.has_brand !== '-') {
        brandCounts.set(kw.has_brand, (brandCounts.get(kw.has_brand) || 0) + 1);
      }
      if (kw.main_cluster_label) {
        mainClusterCounts.set(kw.main_cluster_label, (mainClusterCounts.get(kw.main_cluster_label) || 0) + 1);
      }
      if (kw.sub_cluster_label) {
        subClusterCounts.set(kw.sub_cluster_label, (subClusterCounts.get(kw.sub_cluster_label) || 0) + 1);
      }
      if (kw.semantic_cluster_label) {
        semanticClusterCounts.set(kw.semantic_cluster_label, (semanticClusterCounts.get(kw.semantic_cluster_label) || 0) + 1);
      }
    });

    const getTop5 = (map: Map<string, number>) => {
      return Array.from(map.entries())
        .sort((a, b) => b[1] - a[1])
        .slice(0, 5);
    };

    return {
      entities: { total: entityCounts.size, top5: getTop5(entityCounts) },
      intents: { total: intentCounts.size, top5: getTop5(intentCounts) },
      queryClasses: { total: queryClassCounts.size, top5: getTop5(queryClassCounts) },
      brands: { total: brandCounts.size, top5: getTop5(brandCounts) },
      mainClusters: { total: mainClusterCounts.size, top5: getTop5(mainClusterCounts) },
      subClusters: { total: subClusterCounts.size, top5: getTop5(subClusterCounts) },
      semanticClusters: { total: semanticClusterCounts.size, top5: getTop5(semanticClusterCounts) },
    };
  }, [filteredKeywords]);

  const columns = useMemo(() => {
    if (keywords.length === 0) return [];
    const firstRow = keywords[0];
    return Object.keys(firstRow);
  }, [keywords]);

  const statCards = [
    { title: 'Entiteiten', data: stats.entities },
    { title: 'Intents', data: stats.intents },
    { title: 'Query Classes', data: stats.queryClasses },
    { title: 'Brands', data: stats.brands },
    { title: 'Main Clusters', data: stats.mainClusters },
    { title: 'Sub Clusters', data: stats.subClusters },
    { title: 'Semantic Clusters', data: stats.semanticClusters },
  ];

  const uniqueOptions = useMemo(() => {
    const getUnique = (field: keyof KeywordRow) => {
      const values = new Set<string>();
      keywords.forEach(kw => {
        const val = kw[field];
        if (val && val !== '-') {
          values.add(String(val));
        }
      });
      return Array.from(values).sort();
    };

    return {
      entities: getUnique('entity'),
      relevanceScores: getUnique('relevance_score'),
      intents: getUnique('intent'),
      queryClasses: getUnique('query_class'),
      brands: getUnique('has_brand'),
      mainClusters: getUnique('main_cluster_label'),
      subClusters: getUnique('sub_cluster_label'),
      semanticClusters: getUnique('semantic_cluster_label'),
    };
  }, [keywords]);

  return (
    <div className="space-y-6">
      <div className="bg-white rounded-lg shadow-sm overflow-hidden">
        <div className="p-6 border-b border-gray-200 flex justify-between items-center">
          <div>
            <h2 className="text-lg font-semibold text-gray-900">Clustering resultaten</h2>
            <p className="text-sm text-gray-500 mt-1">
              {filteredKeywords.length} van {keywords.length} keywords
            </p>
          </div>
          <div className="flex items-center gap-3">
            {selectedRows.size > 0 && (
              <button
                onClick={handleDelete}
                className="flex items-center gap-2 px-4 py-2 bg-red-600 text-white rounded-md hover:bg-red-700 transition-colors"
              >
                <Trash2 className="w-4 h-4" />
                Verwijder ({selectedRows.size})
              </button>
            )}
            <button
              onClick={onDownload}
              className="flex items-center gap-2 px-4 py-2 bg-blue-600 text-white rounded-md hover:bg-blue-700 transition-colors"
            >
              <Download className="w-4 h-4" />
              Download CSV
            </button>
          </div>
        </div>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-4">
        {statCards.map((card) => (
          <div key={card.title} className="bg-white rounded-lg shadow-sm p-5">
            <h3 className="text-sm font-medium text-gray-500 mb-1">{card.title}</h3>
            <p className="text-2xl font-bold text-gray-900 mb-3">
              {card.data.total}
            </p>
            <div className="space-y-1">
              {card.data.top5.map(([name, count]) => (
                <div key={name} className="flex justify-between text-xs">
                  <span className="text-gray-600 truncate mr-2">{name}</span>
                  <span className="text-gray-400">({count})</span>
                </div>
              ))}
            </div>
          </div>
        ))}
      </div>

      <div className="bg-white rounded-lg shadow-sm overflow-hidden">
        <div className="p-6 border-b border-gray-200">
          <h3 className="text-sm font-semibold text-gray-700 mb-4">Filters</h3>
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
            <div>
              <label className="block text-xs font-medium text-gray-700 mb-1">Zoek in queries</label>
              <input
                type="text"
                value={filters.query}
                onChange={(e) => setFilters({ ...filters, query: e.target.value })}
                placeholder="Zoek..."
                className="w-full px-3 py-2 border border-gray-300 rounded-md text-sm focus:outline-none focus:ring-2 focus:ring-blue-500"
              />
            </div>

            <div>
              <label className="block text-xs font-medium text-gray-700 mb-1">Entity</label>
              <select
                value={filters.entity}
                onChange={(e) => setFilters({ ...filters, entity: e.target.value })}
                className="w-full px-3 py-2 border border-gray-300 rounded-md text-sm focus:outline-none focus:ring-2 focus:ring-blue-500"
              >
                <option value="">Alle</option>
                {uniqueOptions.entities.map((opt) => (
                  <option key={opt} value={opt}>{opt}</option>
                ))}
              </select>
            </div>

            <div>
              <label className="block text-xs font-medium text-gray-700 mb-1">Relevance Score</label>
              <select
                value={filters.relevance_score}
                onChange={(e) => setFilters({ ...filters, relevance_score: e.target.value })}
                className="w-full px-3 py-2 border border-gray-300 rounded-md text-sm focus:outline-none focus:ring-2 focus:ring-blue-500"
              >
                <option value="">Alle</option>
                {uniqueOptions.relevanceScores.map((opt) => (
                  <option key={opt} value={opt}>{opt}</option>
                ))}
              </select>
            </div>

            <div>
              <label className="block text-xs font-medium text-gray-700 mb-1">Intent</label>
              <select
                value={filters.intent}
                onChange={(e) => setFilters({ ...filters, intent: e.target.value })}
                className="w-full px-3 py-2 border border-gray-300 rounded-md text-sm focus:outline-none focus:ring-2 focus:ring-blue-500"
              >
                <option value="">Alle</option>
                {uniqueOptions.intents.map((opt) => (
                  <option key={opt} value={opt}>{opt}</option>
                ))}
              </select>
            </div>

            <div>
              <label className="block text-xs font-medium text-gray-700 mb-1">Query Class</label>
              <select
                value={filters.query_class}
                onChange={(e) => setFilters({ ...filters, query_class: e.target.value })}
                className="w-full px-3 py-2 border border-gray-300 rounded-md text-sm focus:outline-none focus:ring-2 focus:ring-blue-500"
              >
                <option value="">Alle</option>
                {uniqueOptions.queryClasses.map((opt) => (
                  <option key={opt} value={opt}>{opt}</option>
                ))}
              </select>
            </div>

            <div>
              <label className="block text-xs font-medium text-gray-700 mb-1">Brand</label>
              <select
                value={filters.has_brand}
                onChange={(e) => setFilters({ ...filters, has_brand: e.target.value })}
                className="w-full px-3 py-2 border border-gray-300 rounded-md text-sm focus:outline-none focus:ring-2 focus:ring-blue-500"
              >
                <option value="">Alle</option>
                {uniqueOptions.brands.map((opt) => (
                  <option key={opt} value={opt}>{opt}</option>
                ))}
              </select>
            </div>

            <div>
              <label className="block text-xs font-medium text-gray-700 mb-1">Main Cluster</label>
              <select
                value={filters.main_cluster_label}
                onChange={(e) => setFilters({ ...filters, main_cluster_label: e.target.value })}
                className="w-full px-3 py-2 border border-gray-300 rounded-md text-sm focus:outline-none focus:ring-2 focus:ring-blue-500"
              >
                <option value="">Alle</option>
                {uniqueOptions.mainClusters.map((opt) => (
                  <option key={opt} value={opt}>{opt}</option>
                ))}
              </select>
            </div>

            <div>
              <label className="block text-xs font-medium text-gray-700 mb-1">Sub Cluster</label>
              <select
                value={filters.sub_cluster_label}
                onChange={(e) => setFilters({ ...filters, sub_cluster_label: e.target.value })}
                className="w-full px-3 py-2 border border-gray-300 rounded-md text-sm focus:outline-none focus:ring-2 focus:ring-blue-500"
              >
                <option value="">Alle</option>
                {uniqueOptions.subClusters.map((opt) => (
                  <option key={opt} value={opt}>{opt}</option>
                ))}
              </select>
            </div>

            <div>
              <label className="block text-xs font-medium text-gray-700 mb-1">Semantic Cluster</label>
              <select
                value={filters.semantic_cluster_label}
                onChange={(e) => setFilters({ ...filters, semantic_cluster_label: e.target.value })}
                className="w-full px-3 py-2 border border-gray-300 rounded-md text-sm focus:outline-none focus:ring-2 focus:ring-blue-500"
              >
                <option value="">Alle</option>
                {uniqueOptions.semanticClusters.map((opt) => (
                  <option key={opt} value={opt}>{opt}</option>
                ))}
              </select>
            </div>
          </div>

          <div className="mt-4 flex justify-end">
            <button
              onClick={() => setFilters({
                query: '',
                entity: '',
                relevance_score: '',
                intent: '',
                query_class: '',
                has_brand: '',
                main_cluster_label: '',
                sub_cluster_label: '',
                semantic_cluster_label: '',
              })}
              className="text-sm text-blue-600 hover:text-blue-700 font-medium"
            >
              Reset filters
            </button>
          </div>
        </div>

        <div className="p-6">
          <div className="overflow-x-auto">
            <table className="min-w-full divide-y divide-gray-200">
              <thead className="bg-gray-50">
                <tr>
                  <th className="px-4 py-3 text-left">
                    <input
                      type="checkbox"
                      checked={selectedRows.size === filteredKeywords.length && filteredKeywords.length > 0}
                      onChange={toggleSelectAll}
                      className="w-4 h-4 text-blue-600 rounded focus:ring-2 focus:ring-blue-500"
                    />
                  </th>
                  {columns.map((col) => (
                    <th
                      key={col}
                      className="px-4 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider"
                    >
                      {col}
                    </th>
                  ))}
                </tr>
              </thead>
              <tbody className="bg-white divide-y divide-gray-200">
                {filteredKeywords.map((keyword, idx) => {
                  const originalIndex = keywords.findIndex(kw => kw === keyword);
                  return (
                    <tr key={idx} className={`hover:bg-gray-50 ${selectedRows.has(originalIndex) ? 'bg-blue-50' : ''}`}>
                      <td className="px-4 py-3">
                        <input
                          type="checkbox"
                          checked={selectedRows.has(originalIndex)}
                          onChange={() => toggleSelectRow(originalIndex)}
                          className="w-4 h-4 text-blue-600 rounded focus:ring-2 focus:ring-blue-500"
                        />
                      </td>
                      {columns.map((col) => (
                        <td key={col} className="px-4 py-3 text-sm text-gray-900 whitespace-nowrap">
                          {keyword[col] !== undefined && keyword[col] !== null
                            ? String(keyword[col])
                            : '-'}
                        </td>
                      ))}
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </div>
      </div>
    </div>
  );
}
