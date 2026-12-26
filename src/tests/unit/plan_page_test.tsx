import { cleanup, render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { MemoryRouter, Route, Routes } from 'react-router-dom';
import { afterEach, expect, it } from 'vitest';
import PlanPage from '@/features/plan/pages/PlanPage';

afterEach(cleanup);

function renderPlans() {
  render(
    <MemoryRouter initialEntries={['/deployments', '/plans']}>
      <Routes>
        <Route path="/deployments" element={<h1>Deployments</h1>} />
        <Route path="/plans" element={<PlanPage />} />
      </Routes>
    </MemoryRouter>,
  );
}

it('keeps the decimal separator in the price text when cents are styled separately', () => {
  renderPlans();
  expect(screen.getByText('€29').textContent).toBe('€29.99');
  expect(screen.getByText('€10').textContent).toBe('€10');
  expect(screen.getByText('€80').textContent).toBe('€80');
});

it('returns to the previous page when the user closes the plan comparison', async () => {
  const user = userEvent.setup();
  renderPlans();
  await user.click(screen.getByRole('button', { name: 'Back' }));
  expect(screen.getByRole('heading', { name: 'Deployments' })).toBeTruthy();
});
