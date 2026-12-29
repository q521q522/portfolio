#!/usr/bin/env bash
# Linux post-boot set-up (simplified rewrite), run inside the guest through VMware Tools.
# Only a disk with no partitions and no filesystem/LVM signature is used.
set -euo pipefail
VG="vg_data"; LV="lv_data"; MNT="/srv/data"

target=""
for d in $(lsblk -dnpo NAME,TYPE | awk '$2 == "disk" { print $1 }'); do
  [[ $(lsblk -nro NAME "$d" | wc -l) -eq 1 ]] || continue   # has partitions
  blkid -p "$d" >/dev/null 2>&1 && continue                  # has a signature
  target="$d"; break
done
[[ -n "$target" ]] || { echo "no blank data disk, nothing to do"; exit 0; }

parted --script "$target" mklabel gpt mkpart primary 0% 100% set 1 lvm on
partprobe "$target" && udevadm settle
part="$(lsblk -nrpo NAME "$target" | sed -n 2p)"

pvcreate "$part"
vgcreate "$VG" "$part"
lvcreate -l 100%FREE -n "$LV" "$VG"
mkfs.xfs "/dev/$VG/$LV"
mkdir -p "$MNT"
echo "/dev/$VG/$LV $MNT xfs defaults 0 0" >> /etc/fstab
mount "$MNT"
