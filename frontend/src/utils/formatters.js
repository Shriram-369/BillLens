export const formatINR = (amount) => {
  if (amount === null || amount === undefined || Number.isNaN(Number(amount))) {
    return '—';
  }
  return `₹${Number(amount).toLocaleString('en-IN', {
    maximumFractionDigits: 2,
  })}`;
};

export const formatCategory = (cat = 'other') =>
  cat
    .replace(/_/g, ' ')
    .replace(/\b\w/g, (c) => c.toUpperCase());
