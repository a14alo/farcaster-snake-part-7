'use client';

import { createConnector } from 'wagmi';
import type { CreateConnectorFn } from 'wagmi';
import { sdk } from '@farcaster/miniapp-sdk';

export const farcasterConnector: CreateConnectorFn = () => {
  return createConnector((config) => ({
    id: 'farcaster',
    name: 'Farcaster Wallet',
    type: 'injected',
    
    async connect() {
      try {
        await sdk.actions.ready();
        const provider = sdk.wallet.ethProvider;
        
        if (!provider) {
          throw new Error('Farcaster wallet provider not available. Please open this app in Warpcast.');
        }

        // Request accounts from Farcaster wallet
        const accounts = await provider.request({
          method: 'eth_requestAccounts',
        }) as string[];

        if (!accounts || accounts.length === 0) {
          throw new Error('No accounts found');
        }

        const chainId = await provider.request({
          method: 'eth_chainId',
        }) as string;

        return {
          accounts: accounts as `0x${string}`[],
          chainId: parseInt(chainId, 16),
        };
      } catch (error) {
        console.error('Failed to connect Farcaster wallet:', error);
        throw error;
      }
    },

    async disconnect() {
      // Farcaster wallet doesn't need explicit disconnect
    },

    async getAccounts() {
      try {
        const provider = sdk.wallet.ethProvider;
        if (!provider) return [];
        
        const accounts = await provider.request({
          method: 'eth_accounts',
        }) as string[];
        
        return accounts as `0x${string}`[];
      } catch {
        return [];
      }
    },

    async getChainId() {
      try {
        const provider = sdk.wallet.ethProvider;
        if (!provider) return config.chains[0].id;
        
        const chainId = await provider.request({
          method: 'eth_chainId',
        }) as string;
        
        return parseInt(chainId, 16);
      } catch {
        return config.chains[0].id;
      }
    },

    async getProvider() {
      return sdk.wallet.ethProvider;
    },

    async isAuthorized() {
      try {
        const provider = sdk.wallet.ethProvider;
        if (!provider) return false;
        
        const accounts = await provider.request({
          method: 'eth_accounts',
        }) as string[];
        
        return accounts && accounts.length > 0;
      } catch {
        return false;
      }
    },

    onAccountsChanged() {},
    onChainChanged() {},
    onDisconnect() {},
  }));
};
