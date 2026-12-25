'use client';

import {
  createContext,
  useContext,
  useEffect,
  useRef,
  useState,
  type ReactNode,
} from 'react';
import { apiFetch } from '@/lib/api-client';
import { USE_MOCK_API } from '@/lib/runtime-mode';
import { DEFAULT_COMPANY_SETTINGS } from '@/lib/settings/company-settings-shared';

const DEFAULT_LOGO_URL = '/assets/Logo.png';
const DEFAULT_BRAND_NAME = DEFAULT_COMPANY_SETTINGS.brandName;
export const COMPANY_BRANDING_UPDATED_EVENT = 'tour-ostad-company-branding-updated';

type CompanyBranding = {
  brandLogoUrl: string;
  brandName: string;
};

const CompanyBrandingContext = createContext<CompanyBranding>({
  brandLogoUrl: DEFAULT_LOGO_URL,
  brandName: DEFAULT_BRAND_NAME,
});

export function CompanyBrandingProvider({ children }: { children: ReactNode }) {
  const [branding, setBranding] = useState<CompanyBranding>({
    brandLogoUrl: DEFAULT_LOGO_URL,
    brandName: DEFAULT_BRAND_NAME,
  });
  const brandingUpdateSequence = useRef(0);

  useEffect(() => {
    if (USE_MOCK_API) return;
    let active = true;
    const updateSequence = brandingUpdateSequence;
    const initialSequence = updateSequence.current;
    const handleBrandingUpdate = (event: Event) => {
      const detail = (event as CustomEvent<Partial<Record<keyof CompanyBranding, unknown>>>).detail;
      updateSequence.current += 1;
      setBranding((current) => ({
        brandLogoUrl: typeof detail?.brandLogoUrl === 'string'
          ? detail.brandLogoUrl || DEFAULT_LOGO_URL
          : current.brandLogoUrl,
        brandName: typeof detail?.brandName === 'string'
          ? detail.brandName.trim() || DEFAULT_BRAND_NAME
          : current.brandName,
      }));
    };

    window.addEventListener(COMPANY_BRANDING_UPDATED_EVENT, handleBrandingUpdate);
    apiFetch<{ brandLogoUrl?: string; brandName?: string }>('/company/contact', {
      forceLive: true,
      cache: 'no-store',
    })
      .then(({ brandLogoUrl, brandName }) => {
      if (active && updateSequence.current === initialSequence) {
          setBranding({
            brandLogoUrl: brandLogoUrl || DEFAULT_LOGO_URL,
            brandName: brandName?.trim() || DEFAULT_BRAND_NAME,
          });
        }
      })
      .catch((error: unknown) => {
        if (!active) return;
        console.error('Could not load public company branding.', error);
      });

    return () => {
      active = false;
      window.removeEventListener(COMPANY_BRANDING_UPDATED_EVENT, handleBrandingUpdate);
    };
  }, []);

  return (
    <CompanyBrandingContext.Provider value={branding}>
      {children}
    </CompanyBrandingContext.Provider>
  );
}

export function useCompanyBrandLogo() {
  return useContext(CompanyBrandingContext).brandLogoUrl;
}

export function useCompanyBrandName() {
  return useContext(CompanyBrandingContext).brandName;
}
