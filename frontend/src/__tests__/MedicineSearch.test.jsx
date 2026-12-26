import React, { useState } from 'react';
import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { vi, test, expect, beforeEach } from 'vitest';

vi.mock('../services/api', () => ({ auditApi: { suggestMedicines: vi.fn() } }));
import { auditApi } from '../services/api';
import MedicineSearch from '../components/MedicineSearch';

const suggestions = [{ type: 'salt', label: 'Paracetamol', sub: 'Generic name', value: 'paracetamol' }, { type: 'brand', label: 'Dolo 650 Tablet', sub: 'Micro Labs', value: 'Dolo 650 Tablet' }];
const Harness = ({ onPick }) => { const [v, setV] = useState(''); return <MedicineSearch value={v} onChange={setV} onPick={onPick} quietSignal={0} />; };
beforeEach(() => { auditApi.suggestMedicines.mockReset(); auditApi.suggestMedicines.mockResolvedValue({ data: { data: { suggestions } } }); });

test('shows suggestions while typing and picks one with the keyboard', async () => {
  const onPick = vi.fn(), user = userEvent.setup();
  render(<Harness onPick={onPick} />);
  await user.type(screen.getByRole('combobox'), 'para');
  expect(await screen.findByRole('listbox')).toBeTruthy();
  expect(screen.getAllByRole('option')).toHaveLength(2);
  await user.keyboard('{ArrowDown}{Enter}');
  expect(onPick).toHaveBeenCalledWith('paracetamol');
});
test('Escape closes the list', async () => {
  const user = userEvent.setup();
  render(<Harness onPick={vi.fn()} />);
  await user.type(screen.getByRole('combobox'), 'dol');
  await screen.findByRole('listbox');
  await user.keyboard('{Escape}');
  expect(screen.queryByRole('listbox')).toBeNull();
});
test('does not ask the server for a single letter', async () => {
  const user = userEvent.setup();
  render(<Harness onPick={vi.fn()} />);
  await user.type(screen.getByRole('combobox'), 'd');
  await new Promise((r) => setTimeout(r, 400));
  expect(auditApi.suggestMedicines).not.toHaveBeenCalled();
});
