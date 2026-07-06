export const statusTone = (status = '') => {
  const value = status.toLowerCase();
  if (value.includes('completed') || value.includes('available') || value.includes('delivered') || value.includes('ready')) return 'success';
  if (value.includes('awaiting') || value.includes('eligible') || value.includes('processing')) return 'warning';
  if (value.includes('out for') || value.includes('assigned')) return 'info';
  return 'neutral';
};
