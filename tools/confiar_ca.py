"""Hace que Chrome confíe en https://localhost, para esta cuenta de Linux y solo para sitios web. Usa la librería NSS del sistema: no instala nada.

    docker compose -f infra/docker-compose.yml cp caddy:/data/caddy/pki/authorities/local/root.crt /tmp/signseal-ca.crt
    python3 tools/confiar_ca.py /tmp/signseal-ca.crt      # después, cerrar Chrome del todo y abrirlo

Para deshacerlo: chrome://certificate-manager, o devolver el respaldo de ~/.pki/nssdb. Si se borra el volumen de Caddy, la autoridad cambia y hay que repetirlo.
"""
import ctypes as C, ssl, sys, os
nss=C.CDLL("libnss3.so"); pr=C.CDLL("libnspr4.so"); P=C.c_void_p
class Item(C.Structure): _fields_=[("type",C.c_int),("data",C.POINTER(C.c_ubyte)),("len",C.c_uint)]
class Trust(C.Structure): _fields_=[("ssl",C.c_uint),("email",C.c_uint),("obj",C.c_uint)]
def ok(c,m):
    if not c: sys.exit(f"{m}: error {pr.PR_GetError()}")
sm=C.CDLL("libsmime3.so")
for l,f in ((nss,"PK11_GetInternalKeySlot"),(nss,"CERT_GetDefaultCertDB"),(sm,"CERT_DecodeCertFromPackage"),(nss,"PK11_FindCertFromNickname")): getattr(l,f).restype=P
der=ssl.PEM_cert_to_DER_cert(open(sys.argv[1]).read()); nick=b"SignSeal local CA"
ok(nss.NSS_InitReadWrite(b"sql:"+os.path.expanduser("~/.pki/nssdb").encode())==0,"abrir")
slot=P(nss.PK11_GetInternalKeySlot()); print("con clave:",nss.PK11_NeedLogin(slot))
cert=P(sm.CERT_DecodeCertFromPackage(der,len(der))); ok(cert.value,"leer")
ok(nss.PK11_ImportCert(slot,cert,C.c_ulong(0),nick,0)==0,"importar")
t=Trust(); ok(nss.CERT_DecodeTrustString(C.byref(t),b"C,,")==0,"confianza")   # solo para sitios web
ok(nss.CERT_ChangeCertTrust(P(nss.CERT_GetDefaultCertDB()),cert,C.byref(t))==0,"guardar")
g=Trust(); c=P(nss.PK11_FindCertFromNickname(nick,None)); ok(c.value,"releer"); nss.CERT_GetCertTrust(c,C.byref(g)); print("guardado",g.ssl,g.email,g.obj)
