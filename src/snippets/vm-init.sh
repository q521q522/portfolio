# Linux post-boot set-up (illustrative), run inside the guest through VMware Tools.
disk="$(find_blank_disk)"   # no partitions and no filesystem signature
[ -n "$disk" ] || exit 0    # nothing blank: never touch the system disk

pvcreate "$disk" && vgcreate vg_data "$disk"
lvcreate -l 100%FREE -n lv_data vg_data && mkfs.xfs /dev/vg_data/lv_data
echo "/dev/vg_data/lv_data /srv/data xfs defaults 0 0" >> /etc/fstab && mount -a

nmcli connection modify "$conn" connection.autoconnect yes ipv6.method disabled
