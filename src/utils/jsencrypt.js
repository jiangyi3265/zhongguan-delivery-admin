import JSEncrypt from 'jsencrypt/bin/jsencrypt.min'

// Legacy helper. Callers supply their own keys at runtime.
export function encrypt(txt, publicKey) {
  if (!publicKey) throw new Error('An RSA public key is required')
  const encryptor = new JSEncrypt()
  encryptor.setPublicKey(publicKey)
  return encryptor.encrypt(txt)
}

export function decrypt(txt, privateKey) {
  if (!privateKey) throw new Error('An RSA private key is required')
  const encryptor = new JSEncrypt()
  encryptor.setPrivateKey(privateKey)
  return encryptor.decrypt(txt)
}
