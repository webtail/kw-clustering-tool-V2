import { useState } from 'react';
import { FileUpload } from './components/FileUpload';
import { ConfigPanel } from './components/ConfigPanel';
import { ResultsTable } from './components/ResultsTable';
import { parseFile, convertToCSV, downloadCSV } from './utils/csvParser';
import { ClusteringConfig, KeywordRow } from './types';
import { Loader2, AlertCircle } from 'lucide-react';

function App() {
  const [file, setFile] = useState<File | null>(null);
  const [keywords, setKeywords] = useState<KeywordRow[]>([]);
  const [results, setResults] = useState<KeywordRow[] | null>(null);
  const [isProcessing, setIsProcessing] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [processingStatus, setProcessingStatus] = useState<string>('');
  const [config, setConfig] = useState<ClusteringConfig>({
    method: 'kmeans',
    minClusterSize: 5,
    model: 'text-embedding-3-small',
    apiKey: '',
  });

  const handleFileSelect = async (selectedFile: File) => {
    setFile(selectedFile);
    setError(null);
    setResults(null);

    try {
      const parsed = await parseFile(selectedFile);
      setKeywords(parsed);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Fout bij inlezen bestand');
      setKeywords([]);
    }
  };

  const handleCluster = async () => {
    if (keywords.length === 0) return;

    if (!config.apiKey) {
      setError('Voer eerst je OpenAI API key in bij de instellingen');
      return;
    }

    setIsProcessing(true);
    setError(null);
    setProcessingStatus('Clustering starten...');

    try {
      const supabaseUrl = import.meta.env.VITE_SUPABASE_URL;
      const supabaseAnonKey = import.meta.env.VITE_SUPABASE_ANON_KEY;

      setProcessingStatus('Keywords clusteren...');
      const response = await fetch(`${supabaseUrl}/functions/v1/cluster`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'Authorization': `Bearer ${supabaseAnonKey}`,
        },
        body: JSON.stringify({
          keywords: keywords.map(k => k.query),
          config: {
            ...config,
            extractEntities: true,
          },
        }),
      });

      if (!response.ok) {
        const errorData = await response.json().catch(() => ({}));
        throw new Error(errorData.error || 'Clustering mislukt. Controleer je API key.');
      }

      const data = await response.json();

      const clusteredKeywords = keywords.map((kw, idx) => ({
        ...kw,
        entity: data.entities?.[idx] || '',
        relevance_score: data.relevance_scores?.[idx] || '',
        intent: data.intents?.[idx] || '',
        query_class: data.query_classes?.[idx] || '',
        has_brand: data.brands?.[idx] || '',
        main_cluster_id: data.main_cluster_ids[idx],
        main_cluster_label: data.main_cluster_labels[data.main_cluster_ids[idx]],
        sub_cluster_id: data.sub_cluster_ids[idx],
        sub_cluster_label: data.sub_cluster_labels[data.sub_cluster_ids[idx]],
        semantic_cluster_id: data.semantic_cluster_ids[idx],
        semantic_cluster_label: data.semantic_cluster_labels[data.semantic_cluster_ids[idx]],
      }));

      setResults(clusteredKeywords);
      setProcessingStatus('');
    } catch (err) {
      if (err instanceof TypeError && err.message.includes('fetch')) {
        setError('Netwerk fout: kan de clustering service niet bereiken. Controleer je internetverbinding.');
      } else {
        setError(err instanceof Error ? err.message : 'Er is een fout opgetreden');
      }
    } finally {
      setIsProcessing(false);
      setProcessingStatus('');
    }
  };

  const handleDownload = () => {
    if (!results) return;
    const csv = convertToCSV(results);
    const timestamp = new Date().toISOString().split('T')[0];
    downloadCSV(csv, `keywords_clustered_${timestamp}.csv`);
  };

  const handleDelete = (indices: number[]) => {
    if (!results) return;
    const newResults = results.filter((_, idx) => !indices.includes(idx));
    setResults(newResults);
  };

  return (
    <div className="min-h-screen bg-gray-50">
      <div className="max-w-7xl mx-auto px-4 py-12">
        <div className="mb-12 text-center">
          <h1 className="text-4xl font-bold text-gray-900 mb-4">
            Keyword Clustering Tool
          </h1>
          <p className="text-lg text-gray-600">
            Groepeer je zoekwoorden automatisch in semantische thema's met AI
          </p>
        </div>

        {error && (
          <div className="mb-6 bg-red-50 border border-red-200 rounded-lg p-4 flex items-start gap-3">
            <AlertCircle className="w-5 h-5 text-red-600 flex-shrink-0 mt-0.5" />
            <div>
              <h3 className="font-semibold text-red-900">Fout</h3>
              <p className="text-sm text-red-700">{error}</p>
            </div>
          </div>
        )}

        {!results && (
          <div className="grid grid-cols-1 lg:grid-cols-3 gap-6 mb-8">
            <div className="lg:col-span-2">
              <FileUpload onFileSelect={handleFileSelect} disabled={isProcessing} />

              {keywords.length > 0 && (
                <div className="mt-6 bg-white rounded-lg shadow-sm p-6">
                  <h3 className="font-semibold text-gray-900 mb-2">
                    Bestand geladen
                  </h3>
                  <p className="text-sm text-gray-600 mb-4">
                    {file?.name} - {keywords.length} keywords gevonden
                  </p>
                  <button
                    onClick={handleCluster}
                    disabled={isProcessing}
                    className="w-full bg-blue-600 text-white py-3 px-6 rounded-lg font-medium hover:bg-blue-700 transition-colors disabled:bg-gray-400 disabled:cursor-not-allowed flex items-center justify-center gap-2"
                  >
                    {isProcessing ? (
                      <>
                        <Loader2 className="w-5 h-5 animate-spin" />
                        {processingStatus || 'Clustering...'}
                      </>
                    ) : (
                      'Start clustering'
                    )}
                  </button>
                </div>
              )}
            </div>

            <div>
              <ConfigPanel
                config={config}
                onConfigChange={setConfig}
                disabled={isProcessing}
              />
            </div>
          </div>
        )}

        {results && (
          <div className="space-y-6">
            <div className="flex justify-between items-center">
              <button
                onClick={() => {
                  setResults(null);
                  setFile(null);
                  setKeywords([]);
                }}
                className="text-blue-600 hover:text-blue-700 font-medium"
              >
                ← Nieuw bestand uploaden
              </button>
            </div>
            <ResultsTable keywords={results} onDownload={handleDownload} onDelete={handleDelete} />
          </div>
        )}

        {!results && keywords.length === 0 && (
          <div className="mt-12 text-center text-gray-500">
            <p className="mb-4">Hoe werkt het?</p>
            <div className="grid grid-cols-1 md:grid-cols-3 gap-6 max-w-4xl mx-auto">
              <div className="bg-white rounded-lg p-6 shadow-sm">
                <div className="w-12 h-12 bg-blue-100 rounded-full flex items-center justify-center mx-auto mb-4">
                  <span className="text-xl font-bold text-blue-600">1</span>
                </div>
                <h3 className="font-semibold text-gray-900 mb-2">Upload je bestand</h3>
                <p className="text-sm text-gray-600">
                  CSV of Excel met een "query" kolom
                </p>
              </div>
              <div className="bg-white rounded-lg p-6 shadow-sm">
                <div className="w-12 h-12 bg-blue-100 rounded-full flex items-center justify-center mx-auto mb-4">
                  <span className="text-xl font-bold text-blue-600">2</span>
                </div>
                <h3 className="font-semibold text-gray-900 mb-2">Configureer instellingen</h3>
                <p className="text-sm text-gray-600">
                  Kies je clustering methode en model
                </p>
              </div>
              <div className="bg-white rounded-lg p-6 shadow-sm">
                <div className="w-12 h-12 bg-blue-100 rounded-full flex items-center justify-center mx-auto mb-4">
                  <span className="text-xl font-bold text-blue-600">3</span>
                </div>
                <h3 className="font-semibold text-gray-900 mb-2">Download resultaten</h3>
                <p className="text-sm text-gray-600">
                  Krijg geclusterde keywords met labels
                </p>
              </div>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}

export default App;
