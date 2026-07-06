import { useCallback, useEffect, useState } from 'react';

export const apiErrorMessage = (error) => {
  const data = error?.response?.data;
  if (typeof data === 'string') {
    if (data.includes('<title>IntegrityError')) {
      return 'This record could not be saved because it conflicts with an existing record. Please check for duplicate values.';
    }
    if (data.includes('<!DOCTYPE html') || data.includes('<html')) {
      return 'The server returned an internal error page. Please check the Django console for details.';
    }
    return data;
  }
  if (data?.detail) return data.detail;
  if (data && typeof data === 'object') {
    return Object.entries(data).map(([key, value]) => `${key}: ${Array.isArray(value) ? value.join(', ') : value}`).join(' ');
  }
  return error?.message || 'The request could not be completed.';
};

export default function useApiResource(loader, initialValue = []) {
  const [data, setData] = useState(initialValue);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const reload = useCallback(async () => {
    setLoading(true);
    setError('');
    try {
      const response = await loader();
      setData(response?.data?.results ?? response?.data ?? response);
    } catch (requestError) {
      setError(apiErrorMessage(requestError));
    } finally {
      setLoading(false);
    }
  }, [loader]);
  useEffect(() => { reload(); }, [reload]);
  return { data, setData, loading, error, reload };
}
