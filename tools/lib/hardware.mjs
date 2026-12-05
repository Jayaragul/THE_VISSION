export const PRECISIONS = { FP32:32, FP16:16, BF16:16, INT8:8, Q4:4, GGUF_Q4:4, GPTQ4:4, AWQ4:4, NF4:4 };

export function estimateMemory({ parametersBillions, precision, context, concurrency, vramGiB, ramGiB, layers, kvHeads, headDimension, runtimeGiB = 2 }) {
  for (const value of [parametersBillions,context,concurrency,vramGiB,ramGiB]) if (!Number.isFinite(value) || value <= 0) throw new Error('Enter positive model, memory and workload values');
  if (!Number.isSafeInteger(context) || !Number.isSafeInteger(concurrency)) throw new Error('Context and concurrent requests must be positive whole numbers');
  if (!PRECISIONS[precision] || !Number.isFinite(runtimeGiB) || runtimeGiB<0) throw new Error('Invalid precision or runtime allowance');
  const bits = PRECISIONS[precision];
  const weightGiB = parametersBillions * 1e9 * bits / 8 / 2**30;
  const quantizationGiB = weightGiB * (bits === 4 ? 0.1 : bits === 8 ? 0.05 : 0);
  const dimensions = [layers,kvHeads,headDimension];
  const knownKV = dimensions.every(value=>Number.isInteger(value) && value>0);
  // Conventional full-attention KV cache in FP16/BF16. Sliding-window, MLA,
  // quantized caches and architecture-specific workspace need separate measurements.
  const kvGiB = knownKV ? 2 * layers * kvHeads * headDimension * context * concurrency * 2 / 2**30 : null;
  const estimatedGiB = weightGiB + quantizationGiB + (kvGiB || 0) + runtimeGiB;
  return {weightGiB,quantizationGiB,kvGiB,runtimeGiB,estimatedGiB,complete:knownKV,
    exceedsVRAM:estimatedGiB>vramGiB,exceedsCombinedMemory:estimatedGiB>vramGiB+ramGiB};
}
