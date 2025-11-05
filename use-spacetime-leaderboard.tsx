'use client';

import { useEffect, useState, useRef, useCallback } from 'react';
import type { Identity } from 'spacetimedb';
import * as moduleBindings from '../spacetime_module_bindings';

type DbConnection = moduleBindings.DbConnection;
type EventContext = moduleBindings.EventContext;
type ErrorContext = moduleBindings.ErrorContext;
type SnakeScore = moduleBindings.SnakeScore;

export function useSpacetimeLeaderboard() {
  const [connected, setConnected] = useState(false);
  const [identity, setIdentity] = useState<Identity | null>(null);
  const [scores, setScores] = useState<ReadonlyMap<string, SnakeScore>>(new Map());
  const connectionRef = useRef<DbConnection | null>(null);

  const saveScore = useCallback((walletAddress: string, username: string, score: number) => {
    if (!connectionRef.current || !connected) return;
    connectionRef.current.reducers.saveScore(walletAddress, username, score);
  }, [connected]);

  useEffect(() => {
    const dbHost = 'wss://maincloud.spacetimedb.com';
    const dbName = process.env.NEXT_PUBLIC_SPACETIME_MODULE_NAME || 'snake-game-leaderboard';

    const onConnect = (connection: DbConnection, id: Identity, _token: string) => {
      console.log('Connected to SpacetimeDB');
      connectionRef.current = connection;
      setIdentity(id);
      setConnected(true);

      // Subscribe to leaderboard table
      connection
        .subscriptionBuilder()
        .onApplied(() => {
          console.log('Subscription applied');
          // Load initial scores
          const initialScores = new Map<string, SnakeScore>();
          for (const score of connection.db.snakeScore.iter()) {
            initialScores.set(score.walletAddress, score);
          }
          setScores(initialScores);
        })
        .onError((error: Error) => {
          console.error('Subscription error:', error);
        })
        .subscribe(['SELECT * FROM snake_score']);

      // Register callbacks for real-time updates
      connection.db.snakeScore.onInsert((_ctx: EventContext | undefined, row: SnakeScore) => {
        setScores((prev: ReadonlyMap<string, SnakeScore>) => new Map(prev).set(row.walletAddress, row));
      });

      connection.db.snakeScore.onUpdate((_ctx: EventContext | undefined, _old: SnakeScore, row: SnakeScore) => {
        setScores((prev: ReadonlyMap<string, SnakeScore>) => new Map(prev).set(row.walletAddress, row));
      });

      connection.db.snakeScore.onDelete((_ctx: EventContext, row: SnakeScore) => {
        setScores((prev: ReadonlyMap<string, SnakeScore>) => {
          const newMap = new Map(prev);
          newMap.delete(row.walletAddress);
          return newMap;
        });
      });
    };

    const onDisconnect = (_ctx: ErrorContext, reason?: Error | null) => {
      console.log('Disconnected from SpacetimeDB:', reason?.message || 'Unknown reason');
      connectionRef.current = null;
      setIdentity(null);
      setConnected(false);
    };

    moduleBindings.DbConnection.builder()
      .withUri(dbHost)
      .withModuleName(dbName)
      .onConnect(onConnect)
      .onDisconnect(onDisconnect)
      .build();
  }, []);

  return {
    connected,
    identity,
    scores,
    saveScore,
  };
}
