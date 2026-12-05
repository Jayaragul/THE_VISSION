import { estimateMemory } from '../../tools/lib/hardware.mjs';
const form = document.querySelector('[data-hardware]');
const output = document.querySelector('[data-hardware-result]');
form?.addEventListener('submit', event => {
  event.preventDefault();
  const fields = new FormData(form);
  const input = Object.fromEntries([...fields].map(([key,value]) => [key,key==='precision'?value:Number(value)]));
  try {
    const result = estimateMemory(input);
    const gib = value => value.toFixed(2)+' GiB';
    output.textContent = `Weights ${gib(result.weightGiB)}. Quantization allowance ${gib(result.quantizationGiB)}. KV cache ${result.kvGiB===null?'unavailable without architecture dimensions':gib(result.kvGiB)}. Runtime allowance ${gib(result.runtimeGiB)}. ${result.complete?'Estimated total':'Known subtotal'} ${gib(result.estimatedGiB)}. ${result.exceedsVRAM?'Exceeds selected VRAM.':'Within the selected VRAM before unmeasured overhead.'} ${result.exceedsCombinedMemory?'Also exceeds combined GPU and system memory.':''}`;
  } catch(error) { output.textContent=error.message; }
});
