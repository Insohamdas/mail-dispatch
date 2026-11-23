'use client';

import React, { useState } from 'react';
import { Search, Zap, Loader2 } from 'lucide-react';
import { useSearch } from '../../hooks/useSearch';
import { Badge } from '../ui/badge';

export interface TopSearchBarProps {
  onSelectResult?: (email: any) => void;
}

export const TopSearchBar: React.FC<TopSearchBarProps> = ({ onSelectResult }) => {
  const [query, setQuery] = useState('');
  const { data, isLoading } = useSearch(query);

  return (
    <div className="relative w-full max-w-lg">
      <div className="relative flex items-center">
        <Search className="absolute left-3.5 h-4 w-4 text-gray-400" />
        <input
          type="text"
          value={query}
          onChange={(e) => setQuery(e.target.value)}
          placeholder="Instant search emails by subject, recipient, body..."
          className="w-full rounded-xl border border-gray-800 bg-gray-900/80 pl-10 pr-24 py-2 text-sm text-gray-100 placeholder-gray-500 focus:border-blue-500 focus:outline-none focus:ring-1 focus:ring-blue-500"
        />
        <div className="absolute right-2.5 flex items-center space-x-1.5">
          {isLoading ? (
            <Loader2 className="h-3.5 w-3.5 animate-spin text-blue-400" />
          ) : data?.tookMs !== undefined && query.length > 1 ? (
            <Badge variant="info" className="text-[10px] py-0 px-1.5 font-mono">
              <Zap className="h-2.5 w-2.5 mr-0.5" />
              {data.tookMs}ms
            </Badge>
          ) : (
            <Badge variant="default" className="text-[10px] py-0 px-1.5 text-gray-400 font-semibold">
              ES 8
            </Badge>
          )}
        </div>
      </div>

      {query.length > 1 && data?.hits && data.hits.length > 0 && (
        <div className="absolute z-50 mt-2 w-full rounded-xl border border-gray-800 bg-gray-900/95 p-2 shadow-2xl backdrop-blur-md max-h-96 overflow-y-auto">
          <div className="px-2 py-1 text-[11px] font-semibold text-gray-400 border-b border-gray-800 mb-1 flex justify-between">
            <span>Found {data.total} results in {data.tookMs}ms</span>
            <span className="text-blue-400">Elasticsearch 8</span>
          </div>
          {data.hits.map((hit: any) => (
            <div
              key={hit.id}
              onClick={() => onSelectResult && onSelectResult(hit)}
              className="p-2 rounded-lg hover:bg-gray-800 cursor-pointer transition-colors"
            >
              <div className="flex justify-between items-center text-xs">
                <span className="font-semibold text-gray-200">{hit.recipient}</span>
                <span className="text-[10px] text-gray-400">{hit.status}</span>
              </div>
              <div className="text-xs text-gray-400 truncate mt-0.5">{hit.subject}</div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
};

