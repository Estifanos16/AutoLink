FROM postgres:18

RUN apt-get update \
    && apt-get install -y --no-install-recommends awscli \
    && rm -rf /var/lib/apt/lists/*

COPY restore-test.sh /restore-test.sh
RUN chmod +x /restore-test.sh

CMD ["/restore-test.sh"]
