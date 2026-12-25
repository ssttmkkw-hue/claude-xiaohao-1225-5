import { render } from 'preact';
import '../cards';
import { App } from './app';
import './style.css';

render(<App />, document.getElementById('app')!);
