import { useState, useEffect } from 'react'
import axios from 'axios'
import {
  Chart as ChartJS,
  CategoryScale,
  LinearScale,
  BarElement,
  Title,
  Tooltip,
  Legend,
} from 'chart.js'
import { Bar } from 'react-chartjs-2'

ChartJS.register(
  CategoryScale,
  LinearScale,
  BarElement,
  Title,
  Tooltip,
  Legend
)

function App() {
  const [url, setUrl] = useState('')
  const [strategy, setStrategy] = useState('hash')
  const [shortUrl, setShortUrl] = useState('')
  const [analytics, setAnalytics] = useState(null)
  const [loading, setLoading] = useState(false)
  const [view, setView] = useState('shorten') // 'shorten' or 'analytics'

  const handleShorten = async (e) => {
    e.preventDefault()
    setLoading(true)
    try {
      const res = await axios.post('/api/shorten', { url, strategy })
      setShortUrl(res.data.short_url)
    } catch (err) {
      alert('Error shortening URL')
    } finally {
      setLoading(false)
    }
  }

  const fetchAnalytics = async (code) => {
    try {
      const res = await axios.get(`/api/analytics/${code}`)
      setAnalytics(res.data)
      setView('analytics')
    } catch (err) {
      alert('Error fetching analytics')
    }
  }

  const chartData = analytics ? {
    labels: analytics.history.map(h => new Date(h.hour).toLocaleString()),
    datasets: [
      {
        label: 'Clicks',
        data: analytics.history.map(h => h.clicks),
        backgroundColor: 'rgba(56, 189, 248, 0.5)',
        borderColor: '#38bdf8',
        borderWidth: 1,
      },
    ],
  } : null

  return (
    <div className="container">
      <header style={{ textAlign: 'center', marginBottom: '3rem' }}>
        <h1 className="gradient-text" style={{ fontSize: '3rem', margin: 0 }}>NanoLink</h1>
        <p style={{ opacity: 0.6 }}>Scalable Distributed URL Shortener</p>
      </header>

      {view === 'shorten' ? (
        <section className="glass" style={{ padding: '2rem' }}>
          <form onSubmit={handleShorten}>
            <label>Long URL</label>
            <input
              data-testid="url-input"
              type="url"
              placeholder="https://example.com/very-long-url"
              value={url}
              onChange={(e) => setUrl(e.target.value)}
              required
            />
            
            <label>ID Strategy</label>
            <select
              data-testid="strategy-select"
              value={strategy}
              onChange={(e) => setStrategy(e.target.value)}
            >
              <option value="hash">Hash-based (MD5)</option>
              <option value="snowflake">Snowflake-inspired (Twitter)</option>
            </select>

            <button
              data-testid="shorten-button"
              type="submit"
              className="btn-primary"
              style={{ width: '100%' }}
              disabled={loading}
            >
              {loading ? 'Shortening...' : 'Generate Short Link'}
            </button>
          </form>

          {shortUrl && (
            <div data-testid="result-display" className="glass" style={{ marginTop: '2rem', padding: '1rem', textAlign: 'center', background: 'rgba(56, 189, 248, 0.1)' }}>
              <p>Your short link is ready:</p>
              <a href={shortUrl} target="_blank" rel="noreferrer" style={{ color: '#38bdf8', fontWeight: 'bold', fontSize: '1.2rem' }}>
                {shortUrl}
              </a>
              <div style={{ marginTop: '1rem' }}>
                <button
                  className="btn-primary"
                  style={{ background: 'transparent', border: '1px solid #38bdf8', color: '#38bdf8' }}
                  onClick={() => fetchAnalytics(shortUrl.split('/').pop())}
                >
                  View Analytics
                </button>
              </div>
            </div>
          )}
        </section>
      ) : (
        <section className="glass" style={{ padding: '2rem' }}>
          <button
            onClick={() => setView('shorten')}
            style={{ background: 'transparent', border: 'none', color: '#38bdf8', cursor: 'pointer', marginBottom: '1rem' }}
          >
            &larr; Back to Shortener
          </button>
          
          <h2 className="gradient-text">Analytics for {shortUrl.split('/').pop()}</h2>
          <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '1rem', marginBottom: '2rem' }}>
            <div className="glass" style={{ padding: '1rem', textAlign: 'center' }}>
              <p style={{ opacity: 0.6, margin: 0 }}>Total Clicks</p>
              <p style={{ fontSize: '2rem', fontWeight: 'bold', margin: 0 }}>{analytics.total_clicks}</p>
            </div>
          </div>

          <div data-testid="analytics-chart" style={{ height: '300px' }}>
            {analytics.history.length > 0 ? (
              <Bar
                data={chartData}
                options={{
                  responsive: true,
                  maintainAspectRatio: false,
                  scales: {
                    y: { beginAtZero: true, grid: { color: 'rgba(255,255,255,0.1)' } },
                    x: { grid: { display: false } }
                  },
                  plugins: {
                    legend: { display: false }
                  }
                }}
              />
            ) : (
              <p style={{ textAlign: 'center', opacity: 0.5, paddingTop: '4rem' }}>No click data yet</p>
            )}
          </div>
        </section>
      )}
    </div>
  )
}

export default App
