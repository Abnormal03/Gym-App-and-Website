import { useCallback, useEffect, useRef, useState } from "react";
import { providerService } from "../services/provider.service";
import { Provider, ProviderType } from "../types/gym.types";
import { getUserErrorMessage } from "../utils/apiError";

export const useProviderDetails = (
  providerId: number | null,
  type: ProviderType,
) => {
  const [provider, setProvider] = useState<Provider | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const requestId = useRef(0);

  const fetchProvider = useCallback(async () => {
    const currentRequest = ++requestId.current;
    if (providerId === null || !Number.isSafeInteger(providerId) || providerId <= 0) {
      setProvider(null);
      setError("Provider not found.");
      setLoading(false);
      return;
    }

    setLoading(true);
    setError(null);
    try {
      const result = await providerService.findById(providerId, type);
      if (!result) {
        throw new Error("Provider not found.");
      }
      if (requestId.current === currentRequest) setProvider(result);
    } catch (err) {
      if (requestId.current === currentRequest) {
        setProvider(null);
        setError(getUserErrorMessage(err, "Provider details could not be loaded. Please try again."));
      }
    } finally {
      if (requestId.current === currentRequest) setLoading(false);
    }
  }, [providerId, type]);

  useEffect(() => {
    void fetchProvider();
  }, [fetchProvider]);

  return { provider, loading, error, refetch: fetchProvider };
};
