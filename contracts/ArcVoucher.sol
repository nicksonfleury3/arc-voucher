// SPDX-License-Identifier: MIT
pragma solidity ^0.8.20;
contract ArcVoucher {
    struct V { address issuer; string label; uint256 value; bytes32 codeHash; bool redeemed; address holder; }
    V[] public items;
    mapping(address => uint256[]) private issuerMap;
    event Issued(uint256 indexed id, address indexed issuer, uint256 value);
    event Redeemed(uint256 indexed id, address indexed holder);
    function issue(string calldata label, bytes32 codeHash) external payable returns (uint256 id) {
        require(msg.value > 0, "zero");
        id = items.length; items.push(V(msg.sender, label, msg.value, codeHash, false, address(0)));
        issuerMap[msg.sender].push(id); emit Issued(id, msg.sender, msg.value);
    }
    function redeem(uint256 id, string calldata code) external {
        V storage v = items[id]; require(!v.redeemed, "used"); require(keccak256(bytes(code)) == v.codeHash, "bad code");
        v.redeemed = true; v.holder = msg.sender;
        (bool ok,) = payable(msg.sender).call{value: v.value}(""); require(ok, "fail"); emit Redeemed(id, msg.sender);
    }
    function get(uint256 id) external view returns (V memory) { return items[id]; }
    function getIssuer(address u) external view returns (uint256[] memory) { return issuerMap[u]; }
    function total() external view returns (uint256) { return items.length; }
}
