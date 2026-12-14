import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import { App } from './App';
// A ordem importa: a base primeiro, cada área depois. Uma regra de área pode
// refinar a base; o contrário nunca deveria ser preciso.
import './estilos.css';
import './estilos/entrada.css';
import './estilos/lobby.css';
import './estilos/mesa.css';
import './estilos/fim.css';

createRoot(document.getElementById('raiz')!).render(
  <StrictMode>
    <App />
  </StrictMode>,
);
