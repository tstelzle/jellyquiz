import { useEffect, useRef, useState, type CSSProperties } from 'react'
import {
  ArrowLeft,
  Check,
  ChevronRight,
  Library,
  LockKeyhole,
  Music2,
  Play,
  Plus,
  RotateCcw,
  Server,
  Settings2,
  Trophy,
  UserRound,
  X,
} from 'lucide-react'
import './App.css'

type Screen = 'connect' | 'setup' | 'guess' | 'reveal' | 'final'

type Track = {
  id: string
  title: string
  artist: string
  year: number
  album: string
  audioUrl?: string
  imageUrl?: string
  accent: string
}

type Player = { id: number; name: string; score: number }
type Library = { id: string; name: string }
type JellyfinSession = { baseUrl: string; accessToken: string; userId: string }

const demoTracks: Track[] = [
  { id: '1', title: 'Midnight Drive', artist: 'The Satellites', year: 1986, album: 'Neon Roads', accent: '#ff6b35' },
  { id: '2', title: 'Golden Hour', artist: 'Maya Lane', year: 1994, album: 'Slow Summer', accent: '#ffd166' },
  { id: '3', title: 'Future Echoes', artist: 'Cassette Club', year: 2007, album: 'Digital Memory', accent: '#7c5cff' },
  { id: '4', title: 'Stay Awhile', artist: 'Juniper', year: 2012, album: 'Wild Garden', accent: '#35d07f' },
  { id: '5', title: 'Blue City', artist: 'Night Service', year: 1989, album: 'After Dark', accent: '#287fdb' },
  { id: '6', title: 'Sunday Static', artist: 'Paper Shapes', year: 2001, album: 'On the Radio', accent: '#e84a9a' },
]

function App() {
  const [screen, setScreen] = useState<Screen>('connect')
  const [demoMode, setDemoMode] = useState(true)
  const [serverUrl, setServerUrl] = useState('')
  const [username, setUsername] = useState('')
  const [password, setPassword] = useState('')
  const [players, setPlayers] = useState<Player[]>([
    { id: 1, name: 'Player 1', score: 0 },
  ])
  const [playerName, setPlayerName] = useState('')
  const [roundCount, setRoundCount] = useState(10)
  const [clipLength, setClipLength] = useState(15)
  const [round, setRound] = useState(1)
  const [guess, setGuess] = useState('')
  const [tracks, setTracks] = useState<Track[]>(demoTracks)
  const [trackIndex, setTrackIndex] = useState(0)
  const [isPlaying, setIsPlaying] = useState(false)
  const [connecting, setConnecting] = useState(false)
  const [libraries, setLibraries] = useState<Library[]>([])
  const [selectedLibrary, setSelectedLibrary] = useState('Demo library')
  const [jellyfinSession, setJellyfinSession] = useState<JellyfinSession | null>(null)
  const [loadingLibrary, setLoadingLibrary] = useState(false)
  const audioRef = useRef<HTMLAudioElement>(null)

  const currentPlayer = players[(round - 1) % players.length]
  const currentTrack = tracks[trackIndex % tracks.length]
  const totalRounds = roundCount * players.length
  const playerRound = Math.ceil(round / players.length)

  useEffect(() => {
    if (!isPlaying || !audioRef.current || clipLength === 0) return
    const timer = window.setTimeout(() => {
      audioRef.current?.pause()
      setIsPlaying(false)
    }, clipLength * 1000)
    return () => window.clearTimeout(timer)
  }, [isPlaying, clipLength])

  const addPlayer = () => {
    const name = playerName.trim()
    if (!name) return
    setPlayers([...players, { id: Date.now(), name, score: 0 }])
    setPlayerName('')
  }

  const removePlayer = (id: number) => {
    if (players.length === 1) return
    setPlayers(players.filter((player) => player.id !== id))
  }

  const loadJellyfinLibrary = async (library: Library, session: JellyfinSession) => {
    setLoadingLibrary(true)
    try {
      const params = new URLSearchParams({
        api_key: session.accessToken,
        Recursive: 'true',
        IncludeItemTypes: 'Audio',
        ParentId: library.id,
        Fields: 'ProductionYear,ImageTags,Artists,Album',
        SortBy: 'Random',
        Limit: '100',
      })
      const itemsResponse = await fetch(`${session.baseUrl}/Items?${params}`, {
        headers: { 'X-Emby-Token': session.accessToken },
      })
      if (!itemsResponse.ok) throw new Error(`Could not load ${library.name}.`)

      const itemsData = await itemsResponse.json()
      const usable = (itemsData.Items as Record<string, unknown>[]).filter(
        (item) => typeof item.ProductionYear === 'number' && (item.ProductionYear as number) > 0,
      )
      if (usable.length === 0) {
        throw new Error(`${library.name} has no tracks with a usable release year.`)
      }

      setTracks(
        usable.map((item) => {
          const id = item.Id as string
          const imageTags = item.ImageTags as { Primary?: string } | undefined
          return {
            id,
            title: item.Name as string,
            artist: ((item.Artists as string[])?.[0] ?? 'Unknown artist') as string,
            year: item.ProductionYear as number,
            album: (item.Album as string) ?? 'Jellyfin',
            audioUrl: `${session.baseUrl}/Audio/${id}/stream.mp3?api_key=${encodeURIComponent(session.accessToken)}&Static=true`,
            imageUrl: imageTags?.Primary
              ? `${session.baseUrl}/Items/${id}/Images/Primary?api_key=${encodeURIComponent(session.accessToken)}`
              : undefined,
            accent: '#7c5cff',
          }
        }),
      )
      setSelectedLibrary(library.name)
    } catch (error) {
      window.alert(error instanceof Error ? error.message : 'Could not load this library.')
    } finally {
      setLoadingLibrary(false)
    }
  }

  const connectJellyfin = async () => {
    setConnecting(true)
    setDemoMode(false)
    try {
      if (!serverUrl.trim() || !username || !password) {
        throw new Error('Enter a server, username and password.')
      }

      let jellyfinUrl: URL
      try {
        jellyfinUrl = new URL(serverUrl.trim())
      } catch {
        throw new Error('Enter a valid Jellyfin server address.')
      }
      const isLoopback = ['localhost', '127.0.0.1', '[::1]'].includes(jellyfinUrl.hostname)
      if (jellyfinUrl.protocol !== 'https:' && !(jellyfinUrl.protocol === 'http:' && isLoopback)) {
        throw new Error('Jellyfin must use HTTPS. HTTP is allowed only for localhost.')
      }
      if (jellyfinUrl.username || jellyfinUrl.password || jellyfinUrl.search || jellyfinUrl.hash) {
        throw new Error('Do not include credentials, query parameters, or a fragment in the server address.')
      }
      const base = jellyfinUrl.href.replace(/\/$/, '')

      const auth = await fetch(`${base}/Users/AuthenticateByName`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'X-Emby-Authorization': `MediaBrowser Client="Jellyquiz", Device="Web", DeviceId="jellyquiz", Version="1.0.0"`,
        },
        body: JSON.stringify({ Username: username, Pw: password }),
      })
      if (!auth.ok) throw new Error('Jellyfin rejected the login.')
      const session = await auth.json()
      const accessToken = session.AccessToken as string
      const userId = session.User.Id as string
      const loginName = (session.User.Name as string | undefined)?.trim() || username.trim()

      const response = await fetch(
        `${base}/Users/${userId}/Views?api_key=${encodeURIComponent(accessToken)}`,
        { headers: { 'X-Emby-Token': accessToken } },
      )
      if (!response.ok) throw new Error('Could not load Jellyfin music libraries.')
      const data = await response.json()
      const views = (data.Items as { Id: string; Name: string; CollectionType?: string }[])
        .filter((item) => item.CollectionType === 'music')
        .map((item) => ({ id: item.Id, name: item.Name }))

      if (views.length === 0) throw new Error('No music libraries are available to this Jellyfin account.')

      const sessionInfo = { baseUrl: base, accessToken, userId }
      setLibraries(views)
      setJellyfinSession(sessionInfo)
      setPlayers([{ id: 1, name: loginName, score: 0 }])
      await loadJellyfinLibrary(views[0], sessionInfo)
      setPassword('')
      setUsername('')
      setServerUrl('')
      setScreen('setup')
    } catch (error) {
      setDemoMode(true)
      window.alert(error instanceof Error ? error.message : 'Could not connect to Jellyfin.')
    } finally {
      setConnecting(false)
    }
  }

  const startDemo = () => {
    setDemoMode(true)
    setScreen('setup')
  }

  const startGame = () => {
    setRound(1)
    setTrackIndex(Math.floor(Math.random() * tracks.length))
    setGuess('')
    setScreen('guess')
  }

  const playClip = async () => {
    if (!audioRef.current) {
      setIsPlaying((playing) => !playing)
      return
    }
    if (audioRef.current.paused) {
      try {
        await audioRef.current.play()
        setIsPlaying(true)
      } catch {
        setIsPlaying(true)
      }
    } else {
      audioRef.current.pause()
      setIsPlaying(false)
    }
  }

  const replayClip = () => {
    if (!audioRef.current) {
      setIsPlaying(false)
      window.setTimeout(() => setIsPlaying(true), 0)
      return
    }
    audioRef.current.currentTime = 0
    void audioRef.current.play()
    setIsPlaying(true)
  }

  const submitGuess = () => {
    const numericGuess = Number(guess)
    if (!guess || numericGuess < 1900 || numericGuess > 2100) return
    const distance = Math.abs(numericGuess - currentTrack.year)
    const points = distance === 0 ? 3 : distance <= 2 ? 2 : distance <= 5 ? 1 : 0
    setPlayers((current) =>
      current.map((player) => (player.id === currentPlayer.id ? { ...player, score: player.score + points } : player)),
    )
    setScreen('reveal')
  }

  const nextRound = () => {
    if (round >= totalRounds) {
      setScreen('final')
      return
    }
    setRound((value) => value + 1)
    setTrackIndex((value) => value + 1)
    setGuess('')
    setScreen('guess')
  }

  const resetGame = () => {
    setPlayers((current) => current.map((player) => ({ ...player, score: 0 })))
    setScreen('setup')
  }

  const guessDistance = guess ? Math.abs(Number(guess) - currentTrack.year) : 0
  const guessPoints = guessDistance === 0 ? 3 : guessDistance <= 2 ? 2 : guessDistance <= 5 ? 1 : 0

  return (
    <main className="app-shell">
      {audioRef && currentTrack.audioUrl ? (
        <audio
          ref={audioRef}
          src={currentTrack.audioUrl}
          preload="metadata"
          onEnded={() => setIsPlaying(false)}
        />
      ) : null}

      {screen === 'connect' && (
        <section className="screen connect-screen">
          <header className="brand">
            <div className="brand-mark"><Music2 size={24} strokeWidth={3} /></div>
            <span>Jellyquiz</span>
          </header>

          <div className="connect-card">
            <div className="eyebrow"><Server size={15} /> Jellyfin connection</div>
            <h1>Bring your music<br />to the party.</h1>
            <p className="subtitle">Connect securely to your Jellyfin server.</p>

            <label>
              <span>Server address</span>
              <div className="input-wrap">
                <Server size={18} />
                <input value={serverUrl} onChange={(event) => setServerUrl(event.target.value)} placeholder="Jellyfin server address" />
              </div>
            </label>

            <div className="input-row">
              <label>
                <span>Username</span>
                <div className="input-wrap">
                  <UserRound size={18} />
                  <input value={username} onChange={(event) => setUsername(event.target.value)} placeholder="Jellyfin username" />
                </div>
              </label>
              <label>
                <span>Password</span>
                <div className="input-wrap">
                  <LockKeyhole size={18} />
                  <input type="password" value={password} onChange={(event) => setPassword(event.target.value)} placeholder="••••••••" />
                </div>
              </label>
            </div>

            <button className="primary-button" onClick={connectJellyfin} disabled={connecting}>
              {connecting ? 'Connecting...' : 'Connect to Jellyfin'}
              {!connecting && <ChevronRight size={20} />}
            </button>
            <button className="text-button" onClick={startDemo}>Try demo mode</button>
          </div>

          <div className="privacy-note"><LockKeyhole size={14} /> Your password is sent only to your server.</div>
        </section>
      )}

      {screen === 'setup' && (
        <section className="screen setup-screen">
          <header className="topbar">
            <button className="icon-button" onClick={() => setScreen('connect')} aria-label="Back"><ArrowLeft size={20} /></button>
            <div className="topbar-title">New game</div>
            <button className="icon-button" aria-label="Settings"><Settings2 size={20} /></button>
          </header>

          <div className="setup-content">
            <div className="section-heading">
              <div>
                <div className="eyebrow">Players</div>
                <h2>Who&apos;s playing?</h2>
              </div>
              <span className="count-badge">{players.length}</span>
            </div>

            <div className="player-list">
              {players.map((player, index) => (
                <div className="player-row" key={player.id}>
                  <div className={`avatar avatar-${index % 4}`}>{player.name.slice(0, 1).toUpperCase()}</div>
                  <span>{player.name}</span>
                  {players.length > 1 && (
                    <button onClick={() => removePlayer(player.id)} aria-label={`Remove ${player.name}`}><X size={16} /></button>
                  )}
                </div>
              ))}
            </div>
            <div className="add-player">
              <input
                value={playerName}
                onChange={(event) => setPlayerName(event.target.value)}
                onKeyDown={(event) => event.key === 'Enter' && addPlayer()}
                placeholder="Add player"
              />
              <button onClick={addPlayer} aria-label="Add player"><Plus size={18} /></button>
            </div>

            <div className="section-heading library-heading">
              <div>
                <div className="eyebrow">Music source</div>
                <h2>Choose a library</h2>
              </div>
            </div>
            {demoMode ? (
              <div className="library-card">
                <div className="library-icon"><Library size={22} /></div>
                <div>
                  <strong>Demo library</strong>
                  <span>6 sample tracks</span>
                </div>
              </div>
            ) : (
              <label className="library-picker">
                <span className="library-icon"><Library size={22} /></span>
                <span className="library-picker-copy">
                  <strong>{loadingLibrary ? 'Loading tracks...' : selectedLibrary}</strong>
                  <span>{tracks.length} tracks ready</span>
                </span>
                <select
                  aria-label="Choose a Jellyfin music library"
                  value={libraries.find((library) => library.name === selectedLibrary)?.id ?? libraries[0]?.id}
                  onChange={(event) => {
                    const library = libraries.find((item) => item.id === event.target.value)
                    if (library && jellyfinSession) void loadJellyfinLibrary(library, jellyfinSession)
                  }}
                >
                  {libraries.map((library) => (
                    <option value={library.id} key={library.id}>{library.name}</option>
                  ))}
                </select>
              </label>
            )}

            <div className="rules-grid">
              <label>
                <span>Rounds</span>
                <select value={roundCount} onChange={(event) => setRoundCount(Number(event.target.value))}>
                  <option value={5}>5 per player</option>
                  <option value={10}>10 per player</option>
                  <option value={15}>15 per player</option>
                </select>
              </label>
              <label>
                <span>Clip length</span>
                <select value={clipLength} onChange={(event) => setClipLength(Number(event.target.value))}>
                  <option value={10}>10 seconds</option>
                  <option value={15}>15 seconds</option>
                  <option value={30}>30 seconds</option>
                  <option value={0}>Whole song</option>
                </select>
              </label>
            </div>

            <button className="primary-button start-button" onClick={startGame}>
              Start game <Play size={19} fill="currentColor" />
            </button>
          </div>
        </section>
      )}

      {screen === 'guess' && (
        <section className="screen game-screen">
          <header className="game-header">
            <div>
              <span>Round</span>
              <strong>{playerRound} / {roundCount}</strong>
            </div>
            <div className="turn-indicator">
              <div className="avatar avatar-0">{currentPlayer.name.slice(0, 1).toUpperCase()}</div>
              <div>
                <span>Now playing</span>
                <strong>{currentPlayer.name}</strong>
              </div>
            </div>
          </header>

          <div className="guess-content">
            <div className="record-stage">
              <div className={`record ${isPlaying ? 'spinning' : ''}`} style={{ '--record-accent': currentTrack.accent } as CSSProperties}>
                <div className="record-label"><Music2 size={28} /></div>
              </div>
              {demoMode && <div className="demo-ribbon">Demo track</div>}
            </div>

            <div className="ear-toggle">
              <button className="play-button" onClick={playClip} aria-label={isPlaying ? 'Pause clip' : 'Play clip'}>
                {isPlaying ? <span className="pause-bars"><i /><i /></span> : <Play size={25} fill="currentColor" />}
              </button>
              <button className="replay-button" onClick={replayClip} aria-label="Replay clip"><RotateCcw size={18} /></button>
            </div>

            <h1>What year was it?</h1>

            <div className="year-picker">
              <button onClick={() => setGuess(String(Math.max(1900, (Number(guess) || 2000) - 1)))} aria-label="Decrease year">−</button>
              <input
                aria-label="Year guess"
                type="number"
                min="1900"
                max="2100"
                value={guess}
                onChange={(event) => setGuess(event.target.value)}
                placeholder="YYYY"
              />
              <button onClick={() => setGuess(String(Math.min(2100, (Number(guess) || 2000) + 1)))} aria-label="Increase year">+</button>
            </div>

            <button className="primary-button lock-button" onClick={submitGuess} disabled={!guess}>
              Lock in guess <Check size={20} />
            </button>
          </div>
        </section>
      )}

      {screen === 'reveal' && (
        <section className="screen reveal-screen">
          <header className="topbar">
            <div className="topbar-title">Round reveal</div>
            <div className="round-score"><Trophy size={15} /> {guessPoints} pts</div>
          </header>

          <div className="reveal-content">
            {currentTrack.imageUrl ? (
              <img className="album-art" src={currentTrack.imageUrl} alt="" />
            ) : (
              <div className="album-art generated-art" style={{ '--art-accent': currentTrack.accent } as CSSProperties}>
                <div className="art-orbit" />
                <Music2 size={48} />
              </div>
            )}
            <div className="reveal-copy">
              <div className="eyebrow">That was</div>
              <h1>{currentTrack.title}</h1>
              <p>{currentTrack.artist}</p>
              <div className="actual-year">{currentTrack.year}</div>
              <div className="guess-result">
                <span>You guessed <strong>{guess}</strong></span>
                <strong>{guessDistance === 0 ? 'Spot on!' : `${guessDistance} ${guessDistance === 1 ? 'year' : 'years'} away`}</strong>
              </div>
              <div className="points-earned">+{guessPoints} point{guessPoints === 1 ? '' : 's'}</div>
            </div>
            <button className="primary-button" onClick={nextRound}>
              {round >= totalRounds ? 'See final scores' : 'Next player'} <ChevronRight size={20} />
            </button>
          </div>
        </section>
      )}

      {screen === 'final' && (
        <section className="screen final-screen">
          <header className="brand">
            <div className="brand-mark"><Trophy size={24} strokeWidth={3} /></div>
            <span>Final scores</span>
          </header>
          <div className="podium">
            {[...players].sort((a, b) => b.score - a.score).slice(0, 3).map((player, index) => (
              <div className={`podium-player place-${index + 1}`} key={player.id}>
                {index === 0 && <div className="crown">★</div>}
                <div className={`avatar avatar-${index}`}>{player.name.slice(0, 1).toUpperCase()}</div>
                <strong>{player.name}</strong>
                <span>{player.score} pts</span>
              </div>
            ))}
          </div>
          <div className="score-table">
            {[...players].sort((a, b) => b.score - a.score).map((player, index) => (
              <div className="score-row" key={player.id}>
                <span className="position">{index + 1}</span>
                <div className="avatar avatar-0">{player.name.slice(0, 1).toUpperCase()}</div>
                <strong>{player.name}</strong>
                <span>{player.score} pts</span>
              </div>
            ))}
          </div>
          <div className="final-actions">
            <button className="primary-button" onClick={startGame}>Play again <RotateCcw size={19} /></button>
            <button className="text-button" onClick={resetGame}>Change setup</button>
          </div>
        </section>
      )}
    </main>
  )
}

export default App
