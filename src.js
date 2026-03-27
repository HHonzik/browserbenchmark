"use strict";
const button = document.getElementById('fartButt');
const title = document.querySelector('h1');
const stats = document.getElementById("stats");
let bodyscalingenabled = false;
let bodyscaling = false;
// --- THE OVERLAP ARMY (100 TITLES) ---
const trailCount = 250; 
const ghosts = [];
for(let i = 0; i < trailCount; i++) {
    const g = title.cloneNode(true);
    g.style.position = 'absolute';
    g.style.pointerEvents = 'none';
    // Overlap: Higher index = on top of the main title
    g.style.zIndex = i + 10; 
    g.id = ""; 
    document.body.appendChild(g);
    ghosts.push(g);
}
title.style.zIndex = 1; // Main title stays at the bottom

let audioCtx, analyser, dataArray;
let smoothedIntensity = 0;
let angle = 0;
let history = []; 

function initAudio(element) {
    if (!audioCtx) {
        audioCtx = new(window.AudioContext || window.webkitAudioContext)();
        analyser = audioCtx.createAnalyser();
        analyser.fftSize = 32;
        analyser.connect(audioCtx.destination);
        dataArray = new Uint8Array(analyser.frequencyBinCount);
        updateVisuals();
    }
    const source = audioCtx.createMediaElementSource(element);
    source.connect(analyser);
    bodyscalingenabled = bodyscaling;
}
let lastFrameTime = performance.now();
let cpuTime = 0;
let gpuTime = 0;
let activeLayers = 0; // Global tracker for the stats

function updateVisuals(now) {
    if (!now) now = performance.now(); // Safety for the first frame
    const startCPU = performance.now();
    requestAnimationFrame(updateVisuals);
    if (!analyser) return;

    // --- CPU CALCS ---
    analyser.getByteFrequencyData(dataArray);
    let bassSum = 0;
    for (let i = 0; i < 4; i++) bassSum += dataArray[i];
    let rawIntensity = bassSum / (4 * 255);
    smoothedIntensity += (rawIntensity - smoothedIntensity) * 0.15;

    angle += 0.05 + (smoothedIntensity * 0.4);
    let shake = smoothedIntensity * 150;
    let tx = (Math.random() - 0.5) * shake;
    let ty = (Math.random() - 0.5) * shake;
    
    let currentScale = 1 + (smoothedIntensity * 12 - 12);
    let currentRotate = Math.cos(angle * 0.8) * (smoothedIntensity * 180);
    history.unshift({ tx, ty, scale: currentScale, rotate: currentRotate, hue: (currentScale * 150 - 220) });
    if (history.length > trailCount + 1) history.pop();
    if (bodyscalingenabled) {document.body.style.scale = currentScale}
    const endCPU = performance.now();
    cpuTime = endCPU - startCPU;

    // --- GPU SUBMISSION LOOP ---
    activeLayers = 0;
    ghosts.forEach((g, i) => {
        let data = history[i + 1] || history[0];
        const isTopLayer = i < 60; 
        const gpuBoost = isTopLayer ? ' translateZ(0)' : '';

        // Applying the transform
        g.style.transform = `translate(${data.tx}px, ${data.ty}px) scale(${data.scale}) rotate(${data.rotate}deg)${gpuBoost}`;
        
        if (isTopLayer) {
            g.style.backdropFilter = `invert(${smoothedIntensity * 100}%)`;
            g.style.filter = `hue-rotate(${data.hue}deg) contrast(140%)`;
        } else {
            g.style.backdropFilter = 'none';
            g.style.filter = `hue-rotate(${data.hue}deg) brightness(0.5)`;
        }
        activeLayers++;
    });

    // --- TELEMETRY & BOTTLENECK CHECK ---
    const frameDelta = now - lastFrameTime;
    gpuTime = frameDelta - cpuTime;
    lastFrameTime = now;

    // The 'i' is now 'activeLayers'
    stats.innerHTML = `
        CPU MATH: ${Math.max(cpuTime, 0.001)}ms<br>
        GPU RENDER: ${gpuTime}ms<br>
        BUS LATENCY: ${(gpuTime / Math.max(cpuTime, 0.001)).toFixed(1)}x<br>
        STATUS: ${gpuTime > 4.2 ? '<span style="color:red">GTT SWAP / PCIe OVERLOAD</span>' : '<span style="color:green">VRAM OPTIMAL</span>'}<br>
        LAYERS: ${activeLayers} / 250
    `;
}

button.addEventListener('click', () => {
    const newAudio = new Audio("Montagem.mp3");
    newAudio.currentTime = 0;
    initAudio(newAudio);
    newAudio.play();
    newAudio.loop=true;
    newAudio.onended = () => newAudio.remove();
});

// Prevent manual browser zooming from affecting the layout
window.addEventListener('wheel', (e) => {
    if (e.ctrlKey) e.preventDefault(); // Block Ctrl+Scroll zoom
}, { passive: false });

window.addEventListener('keydown', (e) => {
    if (e.ctrlKey && (e.key === '+' || e.key === '-' || e.key === '0')) {
        e.preventDefault(); // Block Ctrl +/-/0
    }
});