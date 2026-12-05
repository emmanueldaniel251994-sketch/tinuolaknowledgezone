# Model-serving container for dedicated CPU/GPU school hosts.
# Build context MUST be repository root.
FROM node:22-bookworm-slim AS curriculum
WORKDIR /work
COPY assets/js/learning-catalog.js assets/js/data-levels.js /work/assets/js/
COPY local-ai/sync-curriculum.mjs /work/local-ai/
RUN node /work/local-ai/sync-curriculum.mjs

FROM debian:bookworm-slim AS build
RUN apt-get update && apt-get install -y --no-install-recommends git ca-certificates cmake build-essential curl libcurl4-openssl-dev && rm -rf /var/lib/apt/lists/*
ARG LLAMA_CPP_REF=8ebee8b13e59826b2285b7bafb5c7c6f91a1d38c
RUN git clone https://github.com/ggml-org/llama.cpp.git /src/llama.cpp && \
    cd /src/llama.cpp && git checkout "$LLAMA_CPP_REF" && \
    cmake -S . -B build -DCMAKE_BUILD_TYPE=Release -DGGML_NATIVE=OFF -DGGML_METAL=OFF -DGGML_CUDA=OFF -DLLAMA_CURL=OFF && \
    cmake --build build --target llama-server -j 2
RUN mkdir -p /models && curl -fL --retry 3 \
    -o /models/Qwen3-0.6B-Q4_K_M.gguf \
    https://huggingface.co/unsloth/Qwen3-0.6B-GGUF/resolve/main/Qwen3-0.6B-Q4_K_M.gguf && \
    test "$(wc -c </models/Qwen3-0.6B-Q4_K_M.gguf)" -gt 300000000

FROM debian:bookworm-slim
RUN apt-get update && apt-get install -y --no-install-recommends python3 libgomp1 libstdc++6 libcurl4 ca-certificates bash curl && rm -rf /var/lib/apt/lists/*
WORKDIR /app
RUN useradd -m -u 10001 tkz
COPY --from=build /src/llama.cpp/build/bin /opt/llama/bin
COPY --from=build /models /opt/models
COPY local-ai/server.py local-ai/school_worker.py local-ai/sync-curriculum.mjs /app/local-ai/
COPY --from=curriculum /work/local-ai/curriculum.json /app/local-ai/curriculum.json
COPY local-ai/deploy/run.sh /usr/local/bin/tambo-run
RUN chmod 755 /usr/local/bin/tambo-run && chown -R tkz:tkz /app /opt/models
USER tkz
ENV PYTHONUNBUFFERED=1 TAMBO_WORKER_PORT=10000 TAMBO_DEPLOYED_HTTPS_INGRESS=confirmed LD_LIBRARY_PATH=/opt/llama/bin TAMBO_MODEL_TIMEOUT_SECONDS=40 TAMBO_QUEUE_WAIT_SECONDS=8 TAMBO_MAX_WAITING=2
EXPOSE 10000
CMD ["/usr/local/bin/tambo-run"]
