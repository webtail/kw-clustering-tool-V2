import { ClusteringConfig } from '../types';

interface ConfigPanelProps {
  config: ClusteringConfig;
  onConfigChange: (config: ClusteringConfig) => void;
  disabled?: boolean;
}

export function ConfigPanel({ config, onConfigChange, disabled }: ConfigPanelProps) {
  return (
    <div className="bg-white rounded-lg shadow-sm p-6 space-y-6">
      <h2 className="text-lg font-semibold text-gray-900">Clustering instellingen</h2>

      <div>
        <label className="block text-sm font-medium text-gray-700 mb-2">
          Clustering methode
        </label>
        <select
          value={config.method}
          onChange={(e) =>
            onConfigChange({ ...config, method: e.target.value as 'kmeans' | 'hdbscan' })
          }
          disabled={disabled}
          className="w-full px-3 py-2 border border-gray-300 rounded-md focus:ring-2 focus:ring-blue-500 focus:border-blue-500 disabled:bg-gray-100 disabled:cursor-not-allowed"
        >
          <option value="kmeans">K-means (automatisch aantal clusters)</option>
          <option value="hdbscan">HDBSCAN (dynamisch)</option>
        </select>
        <p className="mt-1 text-xs text-gray-500">
          {config.method === 'kmeans'
            ? 'Snelle clustering met voorspelbaar aantal groepen'
            : 'Vindt automatisch aantal clusters en detecteert ruis'}
        </p>
      </div>

      {config.method === 'kmeans' && (
        <div>
          <label className="block text-sm font-medium text-gray-700 mb-2">
            Aantal clusters (optioneel)
          </label>
          <input
            type="number"
            min="2"
            max="50"
            value={config.numClusters || ''}
            onChange={(e) =>
              onConfigChange({
                ...config,
                numClusters: e.target.value ? parseInt(e.target.value) : undefined,
              })
            }
            placeholder="Automatisch bepalen"
            disabled={disabled}
            className="w-full px-3 py-2 border border-gray-300 rounded-md focus:ring-2 focus:ring-blue-500 focus:border-blue-500 disabled:bg-gray-100 disabled:cursor-not-allowed"
          />
          <p className="mt-1 text-xs text-gray-500">
            Laat leeg om automatisch het optimale aantal te berekenen
          </p>
        </div>
      )}

      {config.method === 'hdbscan' && (
        <div>
          <label className="block text-sm font-medium text-gray-700 mb-2">
            Minimale cluster grootte
          </label>
          <input
            type="number"
            min="2"
            max="100"
            value={config.minClusterSize}
            onChange={(e) =>
              onConfigChange({ ...config, minClusterSize: parseInt(e.target.value) || 5 })
            }
            disabled={disabled}
            className="w-full px-3 py-2 border border-gray-300 rounded-md focus:ring-2 focus:ring-blue-500 focus:border-blue-500 disabled:bg-gray-100 disabled:cursor-not-allowed"
          />
          <p className="mt-1 text-xs text-gray-500">
            Minimaal aantal keywords per cluster
          </p>
        </div>
      )}

      <div>
        <label className="block text-sm font-medium text-gray-700 mb-2">
          Embedding model
        </label>
        <select
          value={config.model}
          onChange={(e) =>
            onConfigChange({
              ...config,
              model: e.target.value as 'text-embedding-3-small' | 'text-embedding-3-large',
            })
          }
          disabled={disabled}
          className="w-full px-3 py-2 border border-gray-300 rounded-md focus:ring-2 focus:ring-blue-500 focus:border-blue-500 disabled:bg-gray-100 disabled:cursor-not-allowed"
        >
          <option value="text-embedding-3-small">Small (sneller, goedkoper)</option>
          <option value="text-embedding-3-large">Large (accurater, duurder)</option>
        </select>
        <p className="mt-1 text-xs text-gray-500">
          {config.model === 'text-embedding-3-small'
            ? 'Aanbevolen voor de meeste use cases'
            : 'Betere kwaliteit voor complexe datasets'}
        </p>
      </div>

      <div>
        <label className="block text-sm font-medium text-gray-700 mb-2">
          Business context (optioneel)
        </label>
        <textarea
          value={config.businessContext || ''}
          onChange={(e) =>
            onConfigChange({ ...config, businessContext: e.target.value })
          }
          placeholder="Beschrijf je business (bijv. 'Online kledingwinkel voor duurzame mode' of 'Thuiszorg dienstverlener in Amsterdam')"
          disabled={disabled}
          rows={3}
          className="w-full px-3 py-2 border border-gray-300 rounded-md focus:ring-2 focus:ring-blue-500 focus:border-blue-500 disabled:bg-gray-100 disabled:cursor-not-allowed text-sm resize-none"
        />
        <p className="mt-1 text-xs text-gray-500">
          Krijg een relevantiescore per keyword op basis van je business
        </p>
      </div>

      <div>
        <label className="block text-sm font-medium text-gray-700 mb-2">
          OpenAI API Key
        </label>
        <input
          type="password"
          value={config.apiKey}
          onChange={(e) =>
            onConfigChange({ ...config, apiKey: e.target.value })
          }
          placeholder="sk-..."
          disabled={disabled}
          className="w-full px-3 py-2 border border-gray-300 rounded-md focus:ring-2 focus:ring-blue-500 focus:border-blue-500 disabled:bg-gray-100 disabled:cursor-not-allowed font-mono text-sm"
        />
        <p className="mt-1 text-xs text-gray-500">
          Je API key wordt niet opgeslagen en alleen gebruikt voor deze sessie
        </p>
      </div>
    </div>
  );
}
