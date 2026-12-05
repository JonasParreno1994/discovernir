import { mobileRequest, mobileUrl, type MobileRequestOptions } from '@/lib/tourist-api';

export const enterpriseRequest = <T>(path: string, options?: MobileRequestOptions) =>
    mobileRequest<T>('enterprise', path, options);

export const enterpriseUrl = (path: string) => mobileUrl('enterprise', path);

export type EnterpriseWorkspaceChoice = { id: number; name: string; role: string };
