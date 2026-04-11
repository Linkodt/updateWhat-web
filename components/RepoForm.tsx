'use client';

import { useState } from 'react';
import { useRouter } from 'next/navigation';

interface RepoFormProps {
  initialOwner?: string;
  initialRepo?: string;
  initialFromVersion?: string;
  initialToVersion?: string;
}

export default function RepoForm({
  initialOwner = '',
  initialRepo = '',
  initialFromVersion = '',
  initialToVersion = '',
}: RepoFormProps) {
  const router = useRouter();
  const [owner, setOwner] = useState(initialOwner);
  const [repo, setRepo] = useState(initialRepo);
  const [fromVersion, setFromVersion] = useState(initialFromVersion);
  const [toVersion, setToVersion] = useState(initialToVersion);
  const [isLoading, setIsLoading] = useState(false);
  const [error, setError] = useState('');

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');
    setIsLoading(true);

    try {
      // Validate inputs
      if (!owner.trim() || !repo.trim()) {
        throw new Error('Please enter both owner and repository name');
      }

      if (!fromVersion.trim() || !toVersion.trim()) {
        throw new Error('Please enter both from and to versions');
      }

      // Call the API
      const response = await fetch('/api/analyze', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({
          owner: owner.trim(),
          repo: repo.trim(),
          fromVersion: fromVersion.trim(),
          toVersion: toVersion.trim(),
        }),
      });

      const data = await response.json();

      console.log(data);

      if (!response.ok) {
        throw new Error(data.error || `Analysis failed with status ${response.status}`);
      }

      // Store the result in sessionStorage and redirect to results page
      sessionStorage.setItem('analysisResult', JSON.stringify(data));
      router.push('/analyze');
    } catch (err) {
      console.error('Form submission error:', err);
      setError(err instanceof Error ? err.message : 'An unexpected error occurred');
    } finally {
      setIsLoading(false);
    }
  };

  return (
    <form onSubmit={handleSubmit} className="space-y-6">
      {/* Repository Input */}
      <div className="space-y-4">
        <label className="block text-sm font-medium text-gray-700">
          GitHub Repository
        </label>
        <div className="flex items-center space-x-2">
          <input
            type="text"
            value={owner}
            onChange={(e) => setOwner(e.target.value)}
            placeholder="owner (e.g., facebook)"
            className="flex-1 min-w-0 px-4 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-primary-500 focus:border-primary-500 transition-colors text-black"
            required
            disabled={isLoading}
          />
          <span className="text-gray-500 font-medium">/</span>
          <input
            type="text"
            value={repo}
            onChange={(e) => setRepo(e.target.value)}
            placeholder="repo (e.g., react)"
            className="flex-1 min-w-0 px-4 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-primary-500 focus:border-primary-500 transition-colors text-black"
            required
            disabled={isLoading}
          />
        </div>
        <p className="text-sm text-gray-500">
          Enter the repository owner and name (e.g., facebook/react)
        </p>
      </div>

      {/* Version Inputs */}
      <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
        <div>
          <label className="block text-sm font-medium text-gray-700 mb-2">
            From Version
          </label>
          <input
            type="text"
            value={fromVersion}
            onChange={(e) => setFromVersion(e.target.value)}
            placeholder="e.g., 17.0.0"
            className="w-full px-4 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-primary-500 focus:border-primary-500 transition-colors text-black"
            required
            disabled={isLoading}
          />
          <p className="mt-1 text-sm text-gray-500">
            Current version (e.g., 17.0.0 or v17.0.0)
          </p>
        </div>

        <div>
          <label className="block text-sm font-medium text-gray-700 mb-2">
            To Version
          </label>
          <input
            type="text"
            value={toVersion}
            onChange={(e) => setToVersion(e.target.value)}
            placeholder="e.g., 18.0.0"
            className="w-full px-4 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-primary-500 focus:border-primary-500 transition-colors text-black"
            required
            disabled={isLoading}
          />
          <p className="mt-1 text-sm text-gray-500">
            Target version (e.g., 18.0.0 or v18.0.0)
          </p>
        </div>
      </div>

      {/* Error Message */}
      {error && (
        <div className="bg-red-50 border border-red-200 rounded-lg p-4">
          <div className="flex items-center">
            <svg
              className="w-5 h-5 text-red-400 mr-2"
              fill="currentColor"
              viewBox="0 0 20 20"
            >
              <path
                fillRule="evenodd"
                d="M10 18a8 8 0 100-16 8 8 0 000 16zM8.707 7.293a1 1 0 00-1.414 1.414L8.586 10l-1.293 1.293a1 1 0 101.414 1.414L10 11.414l1.293 1.293a1 1 0 001.414-1.414L11.414 10l1.293-1.293a1 1 0 00-1.414-1.414L10 8.586 8.707 7.293z"
                clipRule="evenodd"
              />
            </svg>
            <span className="text-red-700 text-sm font-medium">{error}</span>
          </div>
        </div>
      )}

      {/* Submit Button */}
      <button
        type="submit"
        disabled={isLoading}
        className="w-full bg-primary-600 text-white font-semibold py-3 px-6 rounded-lg hover:bg-primary-700 focus:outline-none focus:ring-2 focus:ring-primary-500 focus:ring-offset-2 disabled:opacity-50 disabled:cursor-not-allowed transition-colors"
      >
        {isLoading ? (
          <div className="flex items-center justify-center">
            <svg
              className="animate-spin -ml-1 mr-3 h-5 w-5 text-white"
              fill="none"
              viewBox="0 0 24 24"
            >
              <circle
                className="opacity-25"
                cx="12"
                cy="12"
                r="10"
                stroke="currentColor"
                strokeWidth="4"
              />
              <path
                className="opacity-75"
                fill="currentColor"
                d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4zm2 5.291A7.962 7.962 0 014 12H0c0 3.042 1.135 5.824 3 7.938l3-2.647z"
              />
            </svg>
            <span>Analyzing...</span>
          </div>
        ) : (
          'Generate Upgrade Guide'
        )}
      </button>
    </form>
  );
}
