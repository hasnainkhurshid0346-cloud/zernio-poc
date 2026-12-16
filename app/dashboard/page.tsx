'use client';

import { useState, useEffect } from 'react';

interface SocialAccount {
  id: string;
  zernioAccountId: string;
  platform: string;
  username: string;
  status: string;
}

interface Automation {
  id: string;
  keyword: string;
  postUrl?: string;
  dmMessage: string;
  status: string;
}

export default function Dashboard() {
  const [loading, setLoading] = useState(false);
  const [accounts, setAccounts] = useState<SocialAccount[]>([]);
  const [automations, setAutomations] = useState<Automation[]>([]);
  const [statusMessage, setStatusMessage] = useState('');

  // Form State
  const [postUrl, setPostUrl] = useState('');
  const [keyword, setKeyword] = useState('GUIDE');
  const [dmMessage, setDmMessage] = useState("Hey! 👋 Here is the resource link you requested: https://example.com/guide");

  const syncAccounts = async () => {
    try {
      const res = await fetch('/api/sync-accounts');
      const data = await res.json();
      if (data.success) {
        setAccounts(data.savedAccounts || []);
      }
    } catch {
      setStatusMessage('Failed to sync accounts');
    }
  };

  const handleConnectInstagram = async () => {
    setLoading(true);
    setStatusMessage('Fetching Instagram login URL...');
    try {
      const res = await fetch('/api/connect-instagram');
      const data = await res.json();
      if (data.success && data.authUrl) {
        window.location.href = data.authUrl;
      } else {
        setStatusMessage(`Error: ${data.error || 'Failed to get authUrl'}`);
        setLoading(false);
      }
    } catch {
      setStatusMessage('Network error fetching auth URL');
      setLoading(false);
    }
  };

  const handleCreateAutomation = async (e: React.FormEvent) => {
    e.preventDefault();
    setLoading(true);
    setStatusMessage('Saving post automation rule...');

    try {
      let platformPostId = null;

      // If Reel/Post URL is provided, resolve it
      if (postUrl.trim()) {
        const resolveRes = await fetch('/api/resolve-post', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ postUrl: postUrl.trim() }),
        });
        const resolveData = await resolveRes.json();
        if (resolveData.success) {
          platformPostId = resolveData.platformPostId;
        }
      }

      // Create Automation
      const res = await fetch('/api/create-automation', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          keyword,
          dmMessage,
          postUrl: postUrl.trim() || undefined,
          platformPostId: platformPostId || undefined,
        }),
      });

      const data = await res.json();
      if (data.success) {
        setStatusMessage(`✅ SUCCESS! Active rule created for keyword: "${keyword}"`);
        setAutomations((prev) => [...prev, data.automation]);
        setPostUrl('');
      } else {
        setStatusMessage(`Error: ${data.error || 'Failed to create automation'}`);
      }
    } catch {
      setStatusMessage('Error creating automation');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    syncAccounts();
  }, []);

  return (
    <div className="min-h-screen bg-gray-50 p-8 font-sans">
      <div className="max-w-3xl mx-auto bg-white p-6 rounded-xl shadow-md space-y-6">
        <h1 className="text-2xl font-bold text-gray-800">Instagram Comment-to-DM Tool</h1>

        {statusMessage && (
          <div className="p-3 text-sm bg-blue-50 text-blue-800 rounded-lg border border-blue-200">
            {statusMessage}
          </div>
        )}

        {/* Section 1: Connected Account */}
        <div className="p-4 bg-gray-50 border rounded-lg">
          <h2 className="font-semibold text-gray-700 mb-2">1. Connected Account</h2>
          {accounts.length === 0 ? (
            <button
              onClick={handleConnectInstagram}
              disabled={loading}
              className="px-4 py-2 bg-pink-600 hover:bg-pink-700 text-white rounded text-sm font-medium"
            >
              Connect Instagram Account
            </button>
          ) : (
            <div className="flex justify-between items-center bg-emerald-50 border border-emerald-200 p-3 rounded">
              <span className="font-bold text-emerald-800">Connected as @{accounts[0].username}</span>
              <span className="text-xs bg-emerald-200 text-emerald-800 px-2 py-1 rounded">ACTIVE</span>
            </div>
          )}
        </div>

        {/* Section 2: Automation Config */}
        <div className="p-4 bg-gray-50 border rounded-lg">
          <h2 className="font-semibold text-gray-700 mb-2">2. Set Up Reel / Post Automation</h2>
          <form onSubmit={handleCreateAutomation} className="space-y-4">
            <div>
              <label className="block text-xs font-semibold text-gray-600 uppercase mb-1">
                Instagram Reel / Post URL (Optional - leave empty for all posts)
              </label>
              <input
                type="url"
                value={postUrl}
                onChange={(e) => setPostUrl(e.target.value)}
                className="w-full p-2 border rounded text-sm font-mono"
                placeholder="https://www.instagram.com/p/C3xX12345/ or https://www.instagram.com/reel/..."
              />
            </div>

            <div>
              <label className="block text-xs font-semibold text-gray-600 uppercase mb-1">
                Trigger Keyword
              </label>
              <input
                type="text"
                value={keyword}
                onChange={(e) => setKeyword(e.target.value)}
                required
                className="w-full p-2 border rounded text-sm font-mono"
                placeholder="e.g. GUIDE"
              />
            </div>

            <div>
              <label className="block text-xs font-semibold text-gray-600 uppercase mb-1">
                Automated DM Message
              </label>
              <textarea
                value={dmMessage}
                onChange={(e) => setDmMessage(e.target.value)}
                required
                rows={3}
                className="w-full p-2 border rounded text-sm"
                placeholder="Hey! Here is the guide link: https://example.com/guide"
              />
            </div>

            <button
              type="submit"
              disabled={loading || accounts.length === 0}
              className="px-5 py-2 bg-emerald-600 hover:bg-emerald-700 text-white font-medium text-sm rounded transition disabled:opacity-50"
            >
              {loading ? 'Activating...' : '⚡ Activate Post Automation'}
            </button>
          </form>
        </div>

        {/* Section 3: Active Rules */}
        {automations.length > 0 && (
          <div className="p-4 bg-gray-50 border rounded-lg">
            <h2 className="font-semibold text-gray-700 mb-2">3. Active Rules</h2>
            {automations.map((a) => (
              <div key={a.id} className="p-3 bg-white border rounded mb-2 text-sm space-y-1">
                <p className="font-bold text-gray-800">Keyword: "{a.keyword}"</p>
                {a.postUrl && <p className="text-xs text-blue-600 truncate">Target Reel/Post: {a.postUrl}</p>}
                <p className="text-gray-600 text-xs">DM Message: "{a.dmMessage}"</p>
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}