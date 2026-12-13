import React, { useEffect, useRef, useState } from 'react'
import { createRoot } from 'react-dom/client'
import './styles.css'

const clock = new Intl.DateTimeFormat('ru', { hour: '2-digit', minute: '2-digit' })

function Chat() {
  const [name, setName] = useState('')
  const [username, setUsername] = useState('')
  const [connection, setConnection] = useState('idle')
  const [notice, setNotice] = useState('')
  const [draft, setDraft] = useState('')
  const [messages, setMessages] = useState([])
  const socket = useRef(null)
  const log = useRef(null)
  const composer = useRef(null)

  const online = connection === 'online'
  const connecting = connection === 'connecting'

  useEffect(() => {
    if (log.current) log.current.scrollTop = log.current.scrollHeight
  }, [messages])

  useEffect(() => {
    if (online) composer.current.focus()
  }, [online])

  useEffect(() => () => socket.current?.close(), [])

  function join(event) {
    event.preventDefault()
    const chosenName = name.trim()
    if (!chosenName || socket.current) return

    const url = new URL('/ws', window.location.href)
    url.protocol = url.protocol === 'https:' ? 'wss:' : 'ws:'
    url.searchParams.set('username', chosenName)

    const ws = new WebSocket(url)
    socket.current = ws
    setConnection('connecting')
    setNotice('')

    ws.onopen = () => {
      setUsername(chosenName)
      setMessages([])
      setDraft('')
      setConnection('online')
    }
    ws.onmessage = ({ data }) => {
      const message = JSON.parse(data)
      setMessages((current) => [...current, message])
    }
    ws.onclose = ({ code, reason }) => {
      socket.current = null
      setConnection('idle')
      if (code !== 1000) {
        setNotice(reason || 'Связь с сервером потеряна. Войдите в чат снова.')
      }
    }
  }

  function leave() {
    setConnection('closing')
    socket.current?.close(1000)
  }

  function send(event) {
    event.preventDefault()
    const text = draft.trim()
    const ws = socket.current
    if (!text || ws?.readyState !== WebSocket.OPEN) return
    ws.send(JSON.stringify({
      type: 'message',
      username,
      text,
      timestamp: new Date().toISOString(),
    }))
    setDraft('')
  }

  return (
    <main className="chat">
      <aside className="sidebar">
        <div className="brand">
          <span className="brand-icon" aria-hidden="true">···</span>
          <div>
            <h1>Общий чат</h1>
            <p className="subtitle">В реальном времени</p>
          </div>
        </div>
        {online || connection === 'closing' ? (
          <div className="profile">
            <span className="label">Вы вошли как</span>
            <strong>{username}</strong>
            <button type="button" className="secondary" onClick={leave} disabled={!online}>
              Выйти из чата
            </button>
          </div>
        ) : (
          <form onSubmit={join} className="join-form">
            <label htmlFor="username">Ваше имя</label>
            <input id="username" value={name} onChange={(event) => setName(event.target.value)}
              placeholder="Например, Анна" maxLength={24} required disabled={connecting} />
            <button type="submit" disabled={connecting || !name.trim()}>
              {connecting ? 'Подключение…' : 'Войти в чат'}
            </button>
            {notice && <p className="notice" role="alert">{notice}</p>}
          </form>
        )}
      </aside>

      <section className="room" aria-labelledby="room-title">
        <header className="room-header">
          <h2 id="room-title">Сообщения</h2>
          <span className={online ? 'status online' : 'status'} role="status">
            {online ? 'В сети' : connecting ? 'Подключение…' : 'Не в сети'}
          </span>
        </header>

        <div ref={log} className="messages" role="log" aria-label="Сообщения общего чата" tabIndex={0}>
          {!messages.length && (
            <p className="empty">
              {online ? 'Здесь пока тихо. Отправьте первое сообщение.' : 'Введите имя, чтобы присоединиться к чату.'}
            </p>
          )}
          {messages.map((message, index) => {
            const time = clock.format(new Date(message.timestamp))
            if (message.type === 'system') {
              return <p className="system" key={index}>{message.text} <time dateTime={message.timestamp}>{time}</time></p>
            }
            return (
              <article className={message.username === username ? 'message own' : 'message'} key={index}>
                <header className="message-meta">
                  <strong>{message.username}</strong>
                  <time dateTime={message.timestamp}>{time}</time>
                </header>
                <p>{message.text}</p>
              </article>
            )
          })}
        </div>

        <form className="composer" onSubmit={send}>
          <input ref={composer} value={draft} onChange={(event) => setDraft(event.target.value)}
            aria-label="Сообщение" placeholder="Напишите сообщение…" maxLength={1000} disabled={!online} />
          <button type="submit" disabled={!online || !draft.trim()}>Отправить</button>
        </form>
      </section>
    </main>
  )
}

createRoot(document.getElementById('root')).render(<Chat />)
