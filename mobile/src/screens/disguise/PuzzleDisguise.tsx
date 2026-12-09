import React, { useEffect, useRef, useState } from 'react';
import {
  StyleSheet,
  Text,
  TouchableOpacity,
  View,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { PinGateModal } from './PinGateModal';

const STORAGE_BEST = 'aubade_puzzle_best_v1';

type Grid = number[][];

function emptyGrid(): Grid {
  return Array.from({ length: 4 }, () => [0, 0, 0, 0]);
}

function addRandomTile(grid: Grid): Grid {
  const next = grid.map((r) => [...r]);
  const empty: [number, number][] = [];
  for (let r = 0; r < 4; r++) {
    for (let c = 0; c < 4; c++) {
      if (next[r][c] === 0) empty.push([r, c]);
    }
  }
  if (empty.length === 0) return next;
  const [r, c] = empty[Math.floor(Math.random() * empty.length)];
  next[r][c] = Math.random() < 0.9 ? 2 : 4;
  return next;
}

function slideRowLeft(row: number[]): { row: number[]; points: number } {
  const nonZero = row.filter((v) => v !== 0);
  const merged: number[] = [];
  let points = 0;
  for (let i = 0; i < nonZero.length; i++) {
    if (nonZero[i] === nonZero[i + 1]) {
      const val = nonZero[i] * 2;
      merged.push(val);
      points += val;
      i++;
    } else {
      merged.push(nonZero[i]);
    }
  }
  while (merged.length < 4) merged.push(0);
  return { row: merged, points };
}

function rotateCW(grid: Grid): Grid {
  const next = emptyGrid();
  for (let r = 0; r < 4; r++) {
    for (let c = 0; c < 4; c++) {
      next[c][3 - r] = grid[r][c];
    }
  }
  return next;
}

function moveGrid(
  grid: Grid,
  dir: 'left' | 'right' | 'up' | 'down'
): { grid: Grid; points: number; changed: boolean } {
  let g = grid.map((r) => [...r]);
  const turns = dir === 'left' ? 0 : dir === 'down' ? 1 : dir === 'right' ? 2 : 3;
  for (let i = 0; i < turns; i++) g = rotateCW(g);

  let points = 0;
  const moved = g.map((row) => {
    const res = slideRowLeft(row);
    points += res.points;
    return res.row;
  });

  let out = moved;
  for (let i = 0; i < (4 - turns) % 4; i++) out = rotateCW(out);

  const changed = JSON.stringify(out) !== JSON.stringify(grid);
  return { grid: changed ? addRandomTile(out) : out, points, changed };
}

const TILE_COLORS: Record<number, { bg: string; fg: string }> = {
  0: { bg: '#CDC1B4', fg: '#776E65' },
  2: { bg: '#EEE4DA', fg: '#776E65' },
  4: { bg: '#EDE0C8', fg: '#776E65' },
  8: { bg: '#F2B179', fg: '#F9F6F2' },
  16: { bg: '#F59563', fg: '#F9F6F2' },
  32: { bg: '#F67C5F', fg: '#F9F6F2' },
  64: { bg: '#F65E3B', fg: '#F9F6F2' },
  128: { bg: '#EDCF72', fg: '#F9F6F2' },
  256: { bg: '#EDCC61', fg: '#F9F6F2' },
  512: { bg: '#EDC850', fg: '#F9F6F2' },
  1024: { bg: '#EDC53F', fg: '#F9F6F2' },
  2048: { bg: '#EDC22E', fg: '#F9F6F2' },
};

export const PuzzleDisguise: React.FC = () => {
  const [grid, setGrid] = useState<Grid>(() =>
    addRandomTile(addRandomTile(emptyGrid()))
  );
  const [score, setScore] = useState(0);
  const [best, setBest] = useState(128);
  const [showPin, setShowPin] = useState(false);

  const tapCountRef = useRef(0);
  const lastTapRef = useRef(0);

  useEffect(() => {
    AsyncStorage.getItem(STORAGE_BEST).then((val) => {
      if (val) setBest(Number(val));
    });
  }, []);

  const handleSecretBestTap = () => {
    const now = Date.now();
    if (now - lastTapRef.current < 1200) {
      tapCountRef.current += 1;
    } else {
      tapCountRef.current = 1;
    }
    lastTapRef.current = now;
    if (tapCountRef.current >= 3) {
      tapCountRef.current = 0;
      setShowPin(true);
    }
  };

  const handleMove = (dir: 'left' | 'right' | 'up' | 'down') => {
    const res = moveGrid(grid, dir);
    if (!res.changed) return;
    setGrid(res.grid);
    const nextScore = score + res.points;
    setScore(nextScore);
    if (nextScore > best) {
      setBest(nextScore);
      AsyncStorage.setItem(STORAGE_BEST, String(nextScore)).catch(() => {});
    }
  };

  const resetGame = () => {
    setGrid(addRandomTile(addRandomTile(emptyGrid())));
    setScore(0);
  };

  return (
    <SafeAreaView style={styles.root}>
      <View style={styles.container}>
        <View style={styles.header}>
          <View>
            <Text style={styles.title}>2048</Text>
            <Text style={styles.subtitle}>Join numbers to reach 2048</Text>
          </View>
          <View style={styles.scoresRow}>
            <View style={styles.scoreCard}>
              <Text style={styles.scoreLabel}>SCORE</Text>
              <Text style={styles.scoreVal}>{score}</Text>
            </View>
            <TouchableOpacity
              activeOpacity={0.8}
              style={styles.scoreCard}
              onPress={handleSecretBestTap}
            >
              <Text style={styles.scoreLabel}>BEST</Text>
              <Text style={styles.scoreVal}>{best}</Text>
            </TouchableOpacity>
          </View>
        </View>

        <View style={styles.toolbar}>
          <Text style={styles.hint}>Daily Classic Mode</Text>
          <TouchableOpacity style={styles.newBtn} onPress={resetGame}>
            <Text style={styles.newBtnText}>New Game</Text>
          </TouchableOpacity>
        </View>

        <View style={styles.board}>
          {grid.map((row, rIdx) => (
            <View key={rIdx} style={styles.boardRow}>
              {row.map((val, cIdx) => {
                const palette = TILE_COLORS[val] ?? TILE_COLORS[2048];
                return (
                  <View
                    key={cIdx}
                    style={[styles.tile, { backgroundColor: palette.bg }]}
                  >
                    {val > 0 && (
                      <Text
                        style={[
                          styles.tileText,
                          { color: palette.fg, fontSize: val >= 1024 ? 18 : 24 },
                        ]}
                      >
                        {val}
                      </Text>
                    )}
                  </View>
                );
              })}
            </View>
          ))}
        </View>

        <View style={styles.controls}>
          <TouchableOpacity
            style={styles.dirBtn}
            onPress={() => handleMove('up')}
          >
            <Text style={styles.dirText}>▲</Text>
          </TouchableOpacity>
          <View style={styles.midControls}>
            <TouchableOpacity
              style={styles.dirBtn}
              onPress={() => handleMove('left')}
            >
              <Text style={styles.dirText}>◀</Text>
            </TouchableOpacity>
            <TouchableOpacity
              style={styles.dirBtn}
              onPress={() => handleMove('down')}
            >
              <Text style={styles.dirText}>▼</Text>
            </TouchableOpacity>
            <TouchableOpacity
              style={styles.dirBtn}
              onPress={() => handleMove('right')}
            >
              <Text style={styles.dirText}>▶</Text>
            </TouchableOpacity>
          </View>
        </View>
      </View>

      <PinGateModal visible={showPin} onClose={() => setShowPin(false)} />
    </SafeAreaView>
  );
};

const styles = StyleSheet.create({
  root: { flex: 1, backgroundColor: '#FAF8EF' },
  container: {
    flex: 1,
    padding: 20,
    justifyContent: 'center',
    maxWidth: 420,
    width: '100%',
    alignSelf: 'center',
  },
  header: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
  },
  title: { fontSize: 32, fontWeight: '600', color: '#776E65' },
  subtitle: { fontSize: 13, color: '#8F7A66', marginTop: 2 },
  scoresRow: { flexDirection: 'row', gap: 8 },
  scoreCard: {
    backgroundColor: '#BBADA0',
    paddingHorizontal: 12,
    paddingVertical: 8,
    borderRadius: 8,
    alignItems: 'center',
    minWidth: 64,
  },
  scoreLabel: { fontSize: 10, fontWeight: '600', color: '#EEE4DA' },
  scoreVal: { fontSize: 18, fontWeight: '600', color: '#FFFFFF', fontVariant: ['tabular-nums'] },
  toolbar: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginTop: 16,
    marginBottom: 12,
  },
  hint: { color: '#776E65', fontSize: 14, fontWeight: '500' },
  newBtn: {
    backgroundColor: '#8F7A66',
    paddingHorizontal: 14,
    paddingVertical: 8,
    borderRadius: 8,
  },
  newBtnText: { color: '#F9F6F2', fontWeight: '600', fontSize: 13 },
  board: {
    backgroundColor: '#BBADA0',
    borderRadius: 12,
    padding: 8,
    gap: 8,
  },
  boardRow: { flexDirection: 'row', gap: 8 },
  tile: {
    flex: 1,
    aspectRatio: 1,
    borderRadius: 8,
    justifyContent: 'center',
    alignItems: 'center',
  },
  tileText: { fontWeight: '600', fontVariant: ['tabular-nums'] },
  controls: { marginTop: 20, alignItems: 'center', gap: 8 },
  midControls: { flexDirection: 'row', gap: 12 },
  dirBtn: {
    width: 62,
    height: 48,
    backgroundColor: '#EDE0C8',
    borderRadius: 8,
    justifyContent: 'center',
    alignItems: 'center',
    borderWidth: 1,
    borderColor: '#D6C8B4',
  },
  dirText: { fontSize: 18, color: '#776E65', fontWeight: '600' },
});
