"""A software passkey for the tests (test_api, test_oidc): real WebAuthn messages, as a phone or security key sends them."""
import json


class SoftKey:
    """A software passkey: real WebAuthn messages (attestation "none", ES256), as a phone or security key sends them."""
    ORIGIN = "https://health.example.com"   # (test_api's PUBLIC_ORIGINS; passkeys need HTTPS, or localhost)

    def __init__(self, origin=ORIGIN):
        import secrets
        from cryptography.hazmat.primitives.asymmetric import ec
        self.key, self.cid, self.count, self.origin = ec.generate_private_key(ec.SECP256R1()), secrets.token_bytes(32), 0, origin
        self.handle = None

    @staticmethod
    def b64(b):
        import base64
        return base64.urlsafe_b64encode(b).rstrip(b"=").decode()

    @staticmethod
    def unb64(s):
        import base64
        return base64.urlsafe_b64decode(s + "=" * (-len(s) % 4))

    def _client(self, kind, challenge, origin=None):
        return json.dumps({"type": kind, "challenge": challenge, "origin": origin or self.origin, "crossOrigin": False}).encode()

    def _auth_data(self, rp_id, flags, extra=b""):
        import hashlib, struct
        return hashlib.sha256(rp_id.encode()).digest() + bytes([flags]) + struct.pack(">I", self.count) + extra

    def create(self, options):
        import cbor2, struct
        nums = self.key.public_key().public_numbers()
        cose = cbor2.dumps({1: 2, 3: -7, -1: 1, -2: nums.x.to_bytes(32, "big"), -3: nums.y.to_bytes(32, "big")})
        self.handle = options["user"]["id"]
        auth = self._auth_data(options["rp"]["id"], 0x45, bytes(16) + struct.pack(">H", len(self.cid)) + self.cid + cose)
        att = cbor2.dumps({"fmt": "none", "attStmt": {}, "authData": auth})
        return {"id": self.b64(self.cid), "rawId": self.b64(self.cid), "type": "public-key", "clientExtensionResults": {},
                "response": {"clientDataJSON": self.b64(self._client("webauthn.create", options["challenge"])),
                             "attestationObject": self.b64(att), "transports": ["internal"]}}

    def get(self, options, verified=True, origin=None, rp_id=None):
        import hashlib
        from cryptography.hazmat.primitives import hashes
        from cryptography.hazmat.primitives.asymmetric import ec
        self.count += 1
        auth = self._auth_data(rp_id or options["rpId"], 0x05 if verified else 0x01)
        client_data = self._client("webauthn.get", options["challenge"], origin)
        sig = self.key.sign(auth + hashlib.sha256(client_data).digest(), ec.ECDSA(hashes.SHA256()))
        return {"id": self.b64(self.cid), "rawId": self.b64(self.cid), "type": "public-key", "clientExtensionResults": {},
                "response": {"clientDataJSON": self.b64(client_data), "authenticatorData": self.b64(auth),
                             "signature": self.b64(sig), "userHandle": self.handle}}
