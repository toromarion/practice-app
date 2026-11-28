import {createRoot} from 'react-dom/client';
import PracticeApp from './practice-app';
import './globals.css';
createRoot(document.getElementById('root')!).render(<PracticeApp/>);
if('serviceWorker' in navigator&&!import.meta.env.DEV){window.addEventListener('load',()=>{navigator.serviceWorker.register(import.meta.env.BASE_URL+'sw.js',{scope:import.meta.env.BASE_URL,updateViaCache:'none'}).then(reg=>{reg.addEventListener('updatefound',()=>{const worker=reg.installing;worker?.addEventListener('statechange',()=>{if(worker.state==='installed')window.dispatchEvent(new Event(navigator.serviceWorker.controller?'practice-update-ready':'practice-offline-ready'))})});if(reg.active)window.dispatchEvent(new Event('practice-offline-ready'));if(reg.waiting)window.dispatchEvent(new Event('practice-update-ready'))}).catch(()=>window.dispatchEvent(new Event('practice-offline-error')))})}
