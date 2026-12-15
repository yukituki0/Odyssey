// 한국어 조사 붙이기: josa('아킬레우스단', '은는') → '아킬레우스단은'
// 받침이 없거나 한글이 아니면 뒤쪽 조사. '으로'는 ㄹ 받침도 '로'.
export function josa(word, pair) {
  const w = String(word ?? '');
  const c = w.charCodeAt(w.length - 1) - 0xac00;
  const jong = c >= 0 && c < 11172 ? c % 28 : 0;
  if (pair === '으로') return w + (jong && jong !== 8 ? '으로' : '로');
  const [a, b] = { 은는: ['은', '는'], 이가: ['이', '가'], 을를: ['을', '를'], 과와: ['과', '와'] }[pair];
  return w + (jong ? a : b);
}
