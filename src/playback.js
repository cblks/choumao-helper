// 模式的数字与第一版节目单和 ZIP 保持一致。
export const STOP = 0;
export const NEXT = 1;
export const LOOP = 2;
export const modes = ['播完停止', '顺序播放', '单曲循环'];

// 只有旧条目没有独立模式。新节目总是显式使用 STOP，不受旧全局设置影响。
export function rowMode(row, legacyMode = STOP) {
  if ([STOP, NEXT, LOOP].includes(row?.mode)) return row.mode;
  return [NEXT, LOOP].includes(legacyMode) ? legacyMode : STOP;
}

export function slot(row) {
  return { id: row.id, name: row.name, mode: rowMode(row) };
}

export function withMusic(row, type, duration) {
  return { ...slot(row), type, duration };
}

export function neighbor(rows, sounds, current, direction) {
  const index = rows.findIndex((row) => row.id === current);
  if (index < 0) return;
  for (let i = index + direction; rows[i]; i += direction) {
    if (sounds.has(rows[i].id)) return rows[i];
  }
}

export function afterEnd(show, sounds, current) {
  const row = show.rows.find((r) => r.id === current);
  if (!row) return;
  const mode = rowMode(row, show.mode);
  if (mode === NEXT) return neighbor(show.rows, sounds, current, 1);
  // 一般由 audio.loop 完成循环，兼容仍触发 ended 的播放器。
  if (mode === LOOP) return row;
}
