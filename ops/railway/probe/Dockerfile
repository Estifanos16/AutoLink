FROM postgres:18

RUN apt-get update && apt-get install -y --no-install-recommends curl ca-certificates && rm -rf /var/lib/apt/lists/*

COPY probe.sh /probe.sh
RUN chmod +x /probe.sh

CMD ["/probe.sh"]
