// 서버 접속 훅: 로그인 정보로 소켓을 열고, 서버가 보내주는 내 화면 상태를 받는다.
import { useEffect, useRef, useState } from 'react'
import { io } from 'socket.io-client'

export function useGame(auth) {
  const [state, setState] = useState(null)
  const [error, setError] = useState(null)
  const sock = useRef(null)

  useEffect(() => {
    setState(null) // 다른 계정으로 다시 들어올 때 이전 화면이 남지 않게
    if (!auth) return
    const s = io({ auth })
    sock.current = s
    s.on('state', st => setState({ ...st, _recvAt: Date.now() }))
    s.on('connect_error', e => setError(e.message))
    s.on('connect', () => setError(null))
    return () => s.close()
  }, [auth])

  const send = (event, payload) => new Promise(res => sock.current?.emit(event, payload, res))
  return { state, error, send }
}
