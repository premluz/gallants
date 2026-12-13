# Encrypted Keep backups (REQ-056): pg_dump from the same PostgreSQL major as the Keep,
# and age (FACT-032) to encrypt to a public key whose secret never sits on the Keep.
# age is built from source; `go install` checks the module against Go's checksum database.
FROM golang:1.27.4-bookworm@sha256:ce59b41415e2524ae99926fe1f37ce48ba8c194dcbd2a56a65436cdcefa2bd34 AS age
RUN CGO_ENABLED=0 GOBIN=/out go install filippo.io/age/cmd/...@v1.4.0
# rclone copies the encrypted files to the off-site bucket (FACT-076), built the same way.
RUN CGO_ENABLED=0 GOBIN=/out go install github.com/rclone/rclone@v1.76.1

FROM postgres:18-bookworm@sha256:e742a2668255221388004f3a42b6150a2103f5054ab3a4a93ae9e4f01e551c35
COPY --from=age /out/age /out/age-keygen /out/rclone /usr/local/bin/
COPY backup.sh /usr/local/bin/keep-backup
COPY nightly.sh /usr/local/bin/keep-backup-nightly
COPY offsite.sh /usr/local/bin/keep-offsite
ENTRYPOINT ["/usr/local/bin/keep-backup"]
