import { X } from 'lucide-react';
import { KeywordRow } from '../types';

interface ClusterModalProps {
  isOpen: boolean;
  onClose: () => void;
  clusterId: number;
  clusterLabel: string;
  keywords: KeywordRow[];
}

export function ClusterModal({ isOpen, onClose, clusterId, clusterLabel, keywords }: ClusterModalProps) {
  if (!isOpen) return null;

  return (
    <div className="fixed inset-0 z-50 overflow-y-auto">
      <div className="flex items-center justify-center min-h-screen px-4 pt-4 pb-20 text-center sm:block sm:p-0">
        <div
          className="fixed inset-0 transition-opacity bg-gray-500 bg-opacity-75"
          onClick={onClose}
        />

        <div className="inline-block align-bottom bg-white rounded-lg text-left overflow-hidden shadow-xl transform transition-all sm:my-8 sm:align-middle sm:max-w-2xl sm:w-full">
          <div className="bg-white px-6 pt-5 pb-4">
            <div className="flex items-start justify-between mb-4">
              <div>
                <h3 className="text-lg font-semibold text-gray-900">
                  {clusterLabel || (clusterId === -1 ? 'Overige/Noise' : `Cluster ${clusterId}`)}
                </h3>
                <p className="text-xs text-gray-500 mt-1">{keywords.length} keywords</p>
              </div>
              <button
                onClick={onClose}
                className="text-gray-400 hover:text-gray-500 transition-colors"
              >
                <X className="w-6 h-6" />
              </button>
            </div>

            <div className="mt-4 max-h-96 overflow-y-auto">
              <div className="space-y-2">
                {keywords.map((keyword, idx) => (
                  <div
                    key={idx}
                    className="px-4 py-3 bg-gray-50 rounded-lg hover:bg-gray-100 transition-colors"
                  >
                    <p className="text-sm text-gray-900">{keyword.query}</p>
                    {(keyword.clicks !== undefined || keyword.impressions !== undefined) && (
                      <div className="flex gap-4 mt-1 text-xs text-gray-500">
                        {keyword.clicks !== undefined && <span>Clicks: {keyword.clicks}</span>}
                        {keyword.impressions !== undefined && <span>Impressions: {keyword.impressions}</span>}
                      </div>
                    )}
                  </div>
                ))}
              </div>
            </div>
          </div>

          <div className="bg-gray-50 px-6 py-3 flex justify-end">
            <button
              onClick={onClose}
              className="px-4 py-2 bg-white border border-gray-300 rounded-md text-sm font-medium text-gray-700 hover:bg-gray-50 transition-colors"
            >
              Sluiten
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
