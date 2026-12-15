// 서버 접속 훅: 로그인 정보로 소켓을 열고, 서버가 보내주는 내 화면 상태를 받는다.
import { useEffect, useRef, useState } from 'react'
import { io } from 'socket.io-client'

// 실행 중에 화면을 고쳐 다시 빌드하면 서버가 알려 준다 → 화면 아래에 새로고침 안내 (자동으로 새로고침하면 쓰던 내용이 날아가므로)
let firstBuild = null
function noticeBuild(build) {
  if (!build) return
  if (firstBuild === null) { firstBuild = build; return }
  if (build === firstBuild || document.getElementById('update-bar')) return
  const bar = document.createElement('div')
  bar.id = 'update-bar'
  bar.innerHTML = '화면이 새로 바뀌었소 <button type="button">새로고침</button>'
  bar.querySelector('button').onclick = () => location.reload()
  document.body.appendChild(bar)
}

export function useGame(auth) {
  const [state, setState] = useState(null)
  const [error, setError] = useState(null)
  const sock = useRef(null)

  useEffect(() => {
    setState(null) // 다른 계정으로 다시 들어올 때 이전 화면이 남지 않게
    if (!auth) return
    const s = io({ auth })
    sock.current = s
    s.on('state', st => { noticeBuild(st.build); setState({ ...st, _recvAt: Date.now() }) })
    s.on('connect_error', e => setError(e.message))
    s.on('connect', () => setError(null))
    // 서버가 접속을 끊으면(비밀번호 변경 등) 자동으로 다시 붙지 않으므로 다시 시도하고, 안 되면 오류를 보여 준다
    s.on('disconnect', reason => { if (reason === 'io server disconnect') { setError('접속이 끊겼소. 다시 로그인하시오'); s.connect() } })
    return () => s.close()
  }, [auth])

  const send = (event, payload) => new Promise(res => sock.current?.emit(event, payload, res))
  return { state, error, send }
}
